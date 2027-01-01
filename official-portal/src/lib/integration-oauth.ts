import { createHash, createHmac, randomBytes } from 'node:crypto';
import { createIntegrationOAuthState, consumeIntegrationOAuthState, getIntegrationConnectionTokens, upsertIntegrationConnection } from '../db/queries.ts';
import { encryptIntegrationToken, decryptIntegrationToken } from './integration-token-crypto.ts';

export type OAuthProvider = 'meta' | 'x' | 'google' | 'github';

const providerEnv = {
  meta: { id: 'META_CLIENT_ID', secret: 'META_CLIENT_SECRET', redirect: 'META_REDIRECT_URI' },
  x: { id: 'X_CLIENT_ID', secret: 'X_CLIENT_SECRET', redirect: 'X_REDIRECT_URI' },
  google: { id: 'GOOGLE_OAUTH_CLIENT_ID', secret: 'GOOGLE_OAUTH_CLIENT_SECRET', redirect: 'GOOGLE_OAUTH_REDIRECT_URI' },
  github: { id: 'GITHUB_OAUTH_CLIENT_ID', secret: 'GITHUB_OAUTH_CLIENT_SECRET', redirect: 'GITHUB_OAUTH_REDIRECT_URI' },
} as const;

const scopes: Record<OAuthProvider, string[]> = {
  meta: ['public_profile', 'pages_show_list', 'pages_read_engagement', 'instagram_basic'],
  x: ['users.read', 'tweet.read', 'offline.access'],
  google: ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/youtube', 'https://www.googleapis.com/auth/youtube.force-ssl', 'https://www.googleapis.com/auth/yt-analytics.readonly'],
  github: ['read:user', 'user:email'],
};

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}

function config(provider: OAuthProvider) {
  const names = providerEnv[provider];
  return { clientId: required(names.id), clientSecret: required(names.secret), redirectUri: required(names.redirect) };
}

function b64url(value: Buffer): string {
  return value.toString('base64url');
}

function hash(value: string): string {
  return createHmac('sha256', required('INTEGRATION_STATE_SECRET')).update(value).digest('hex');
}

function authEndpoint(provider: OAuthProvider): string {
  if (provider === 'meta') return 'https://www.facebook.com/v23.0/dialog/oauth';
  if (provider === 'x') return 'https://twitter.com/i/oauth2/authorize';
  if (provider === 'github') return 'https://github.com/login/oauth/authorize';
  return 'https://accounts.google.com/o/oauth2/v2/auth';
}

export async function beginOAuth(provider: OAuthProvider, userUid: string): Promise<string> {
  const cfg = config(provider);
  const state = b64url(randomBytes(32));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  await createIntegrationOAuthState({
    stateHash: hash(state),
    userUid,
    provider,
    codeVerifierCiphertext: encryptIntegrationToken(verifier),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  const url = new URL(authEndpoint(provider));
  url.searchParams.set('client_id', cfg.clientId);
  url.searchParams.set('redirect_uri', cfg.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', scopes[provider].join(provider === 'meta' ? ',' : ' '));
  url.searchParams.set('state', state);
  if (provider === 'x' || provider === 'google') {
    url.searchParams.set('code_challenge', challenge);
    url.searchParams.set('code_challenge_method', 'S256');
  }
  if (provider === 'google') {
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
    url.searchParams.set('include_granted_scopes', 'true');
  }
  return url.toString();
}

async function jsonRequest(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error('OAuth provider request failed.');
  return body;
}

export async function finishOAuth(provider: OAuthProvider, state: string, code: string): Promise<void> {
  if (!state || !code || state.length > 512 || code.length > 4096) throw new Error('Invalid OAuth callback parameters.');
  const saved = await consumeIntegrationOAuthState(hash(state), provider);
  if (!saved?.codeVerifierCiphertext) throw new Error('OAuth state is invalid, expired, or already used.');
  const verifier = decryptIntegrationToken(saved.codeVerifierCiphertext);
  const cfg = config(provider);

  let token: Record<string, unknown>;
  if (provider === 'meta') {
    const tokenUrl = new URL('https://graph.facebook.com/v23.0/oauth/access_token');
    tokenUrl.searchParams.set('client_id', cfg.clientId);
    tokenUrl.searchParams.set('client_secret', cfg.clientSecret);
    tokenUrl.searchParams.set('redirect_uri', cfg.redirectUri);
    tokenUrl.searchParams.set('code', code);
    token = await jsonRequest(tokenUrl.toString());
  } else if (provider === 'github') {
    token = await jsonRequest('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: cfg.clientId, client_secret: cfg.clientSecret, code, redirect_uri: cfg.redirectUri, state }),
    });
  } else {
    const endpoint = provider === 'x' ? 'https://api.twitter.com/2/oauth2/token' : 'https://oauth2.googleapis.com/token';
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: cfg.redirectUri,
      code_verifier: verifier,
      client_id: cfg.clientId,
    });
    if (provider === 'google') body.set('client_secret', cfg.clientSecret);
    const auth = provider === 'x'
      ? `Basic ${Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64')}`
      : undefined;
    token = await jsonRequest(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(auth ? { Authorization: auth } : {}) },
      body,
    });
  }

  const accessToken = typeof token['access_token'] === 'string' ? token['access_token'] : '';
  if (!accessToken) throw new Error('OAuth provider did not return an access token.');
  let accountId: string | null = null;
  let label: string | null = null;
  if (provider === 'meta') {
    const profile = await jsonRequest('https://graph.facebook.com/me?fields=id,name', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    accountId = typeof profile['id'] === 'string' ? profile['id'] : null;
    const facebookName = typeof profile['name'] === 'string' ? profile['name'] : null;
    try {
      const pages = await jsonRequest('https://graph.facebook.com/me/accounts?fields=id,name,instagram_business_account{id,username}', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const pageData = Array.isArray(pages['data']) ? pages['data'] as Array<Record<string, unknown>> : [];
      const linkedInstagram = pageData.find((page) => page['instagram_business_account']);
      const instagram = linkedInstagram?.['instagram_business_account'] as Record<string, unknown> | undefined;
      const username = typeof instagram?.['username'] === 'string' ? instagram['username'] : null;
      const instagramId = typeof instagram?.['id'] === 'string' ? instagram['id'] : null;
      const pageName = typeof linkedInstagram?.['name'] === 'string' ? linkedInstagram['name'] : null;
      if (instagramId) accountId = instagramId;
      label = username ? `Instagram @${username}${pageName ? ` · ${pageName}` : ''}` : facebookName;
    } catch {
      label = facebookName;
    }
  } else if (provider === 'x') {
    const profile = await jsonRequest('https://api.twitter.com/2/users/me', { headers: { Authorization: `Bearer ${accessToken}` } });
    const data = profile['data'] as Record<string, unknown> | undefined;
    accountId = typeof data?.['id'] === 'string' ? data['id'] : null;
    label = typeof data?.['name'] === 'string' ? data['name'] : null;
  } else if (provider === 'github') {
    const profile = await jsonRequest('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    });
    accountId = typeof profile['id'] === 'number' ? String(profile['id']) : null;
    label = typeof profile['login'] === 'string' ? `GitHub @${profile['login']}` : null;
  } else {
    const profile = await jsonRequest('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${accessToken}` } });
    accountId = typeof profile['sub'] === 'string' ? profile['sub'] : null;
    label = typeof profile['email'] === 'string' ? profile['email'] : null;
    try {
      const channelResponse = await jsonRequest('https://youtube.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const channels = Array.isArray(channelResponse['items'])
        ? channelResponse['items'] as Array<Record<string, unknown>>
        : [];
      const channel = channels[0];
      const snippet = channel?.['snippet'] as Record<string, unknown> | undefined;
      const channelId = typeof channel?.['id'] === 'string' ? channel['id'] : null;
      const channelTitle = typeof snippet?.['title'] === 'string' ? snippet['title'] : null;
      if (channelId) accountId = channelId;
      if (channelTitle) label = `YouTube: ${channelTitle}${typeof profile['email'] === 'string' ? ` · Google: ${profile['email']}` : ''}`;
    } catch {
      // Keep the Google profile label when YouTube channel access is unavailable.
    }
  }

  const expiresIn = typeof token['expires_in'] === 'number' ? token['expires_in'] : null;
  const refreshToken = typeof token['refresh_token'] === 'string' ? token['refresh_token'] : null;
  const previousTokens = refreshToken ? null : await getIntegrationConnectionTokens(saved.userUid, provider);
  const refreshTokenCiphertext = refreshToken
    ? encryptIntegrationToken(refreshToken)
    : previousTokens?.refreshTokenCiphertext ?? null;
  const grantedScopes = typeof token['scope'] === 'string' ? token['scope'] : (provider === 'google' ? '' : scopes[provider].join(' '));
  await upsertIntegrationConnection({
    userUid: saved.userUid,
    provider,
    providerAccountId: accountId,
    accountLabel: label,
    accessTokenCiphertext: encryptIntegrationToken(accessToken),
    refreshTokenCiphertext,
    scopes: grantedScopes,
    expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
  });
}


export async function revokeOAuthConnection(userUid: string, provider: OAuthProvider): Promise<boolean> {
  const { getIntegrationConnectionTokens, deleteIntegrationConnection } = await import('../db/queries.ts');
  const saved = await getIntegrationConnectionTokens(userUid, provider);
  if (!saved) return false;
  const accessToken = decryptIntegrationToken(saved.accessTokenCiphertext);
  const tokenToRevoke = saved.refreshTokenCiphertext
    ? decryptIntegrationToken(saved.refreshTokenCiphertext)
    : accessToken;
  const cfg = config(provider);
  let response: Response;
  if (provider === 'meta') {
    response = await fetch('https://graph.facebook.com/me/permissions', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } else if (provider === 'x') {
    const body = new URLSearchParams({
      token: tokenToRevoke,
      token_type_hint: saved.refreshTokenCiphertext ? 'refresh_token' : 'access_token',
      client_id: cfg.clientId,
    });
    response = await fetch('https://api.twitter.com/2/oauth2/revoke', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64')}`,
      },
      body,
    });
  } else if (provider === 'github') {
    response = await fetch(`https://api.github.com/applications/${encodeURIComponent(cfg.clientId)}/token`, {
      method: 'DELETE',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Basic ${Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ access_token: accessToken }),
    });
  } else {
    response = await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: tokenToRevoke }),
    });
  }
  if (!response.ok) throw new Error('Provider did not confirm token revocation; local connection was retained.');
  return deleteIntegrationConnection(userUid, provider);
}


export async function refreshOAuthConnection(userUid: string, provider: OAuthProvider): Promise<boolean> {
  const { getIntegrationConnectionTokens, updateIntegrationConnectionTokens } = await import('../db/queries.ts');
  const saved = await getIntegrationConnectionTokens(userUid, provider);
  if (!saved) return false;
  if (!saved.expiresAt || saved.expiresAt.getTime() > Date.now() + 5 * 60 * 1000) return true;
  if (provider === 'meta' || provider === 'github') {
    throw new Error(`${provider === 'meta' ? 'Meta' : 'GitHub'} access tokens require provider-specific reauthorization; automatic refresh is not supported.`);
  }
  if (!saved.refreshTokenCiphertext) {
    throw new Error('This provider did not issue a refresh token. Reconnect the account.');
  }

  const cfg = config(provider);
  const refreshToken = decryptIntegrationToken(saved.refreshTokenCiphertext);
  const endpoint = provider === 'x'
    ? 'https://api.twitter.com/2/oauth2/token'
    : 'https://oauth2.googleapis.com/token';
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: cfg.clientId,
  });
  if (provider === 'google') body.set('client_secret', cfg.clientSecret);
  const auth = provider === 'x'
    ? `Basic ${Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64')}`
    : undefined;
  const token = await jsonRequest(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(auth ? { Authorization: auth } : {}) },
    body,
  });
  const accessToken = typeof token['access_token'] === 'string' ? token['access_token'] : '';
  if (!accessToken) throw new Error('Provider did not return a refreshed access token.');
  const newRefreshToken = typeof token['refresh_token'] === 'string'
    ? token['refresh_token']
    : refreshToken;
  const expiresIn = typeof token['expires_in'] === 'number' ? token['expires_in'] : null;
  await updateIntegrationConnectionTokens({
    userUid,
    provider,
    accessTokenCiphertext: encryptIntegrationToken(accessToken),
    refreshTokenCiphertext: encryptIntegrationToken(newRefreshToken),
    expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
  });
  return true;
}


/** Returns the current user's Google access token only to trusted server modules. */
export async function getGoogleAccessToken(userUid: string): Promise<string> {
  const { getIntegrationConnectionTokens } = await import('../db/queries.ts');
  let saved = await getIntegrationConnectionTokens(userUid, 'google');
  if (!saved) throw new Error('Connect your Google account first.');
  if (saved.expiresAt && saved.expiresAt.getTime() <= Date.now() + 60_000) {
    await refreshOAuthConnection(userUid, 'google');
    saved = await getIntegrationConnectionTokens(userUid, 'google');
  }
  if (!saved) throw new Error('Google connection is no longer available. Reconnect the account.');
  return decryptIntegrationToken(saved.accessTokenCiphertext);
}
