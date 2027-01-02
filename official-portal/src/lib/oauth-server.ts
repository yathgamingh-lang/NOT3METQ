import type { Request, Response } from 'express';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { oauthAccessTokens, oauthAuthorizationCodes, oauthClients } from '../db/schema.ts';
import {
  createOpaqueSecret,
  createPkceS256Challenge,
  isValidPkceChallenge,
  isValidPkceVerifier,
  parseOAuthScopes,
  safeEqualText,
  sha256Hex,
} from './oauth-security.ts';
import type { AuthRequest } from '../middleware/auth.ts';

const DEFAULT_ISSUER = 'https://not3metq-official-portal.vercel.app';
const issuer = () => (process.env['NOT3METQ_PUBLIC_URL'] || DEFAULT_ISSUER).replace(/\/$/, '');
const scopesText = (scopes: string[]) => scopes.join(' ');

function json(res: Response, status: number, value: unknown) {
  res.status(status).setHeader('Cache-Control', 'no-store').setHeader('Pragma', 'no-cache').json(value);
}
function oauthError(res: Response, status: number, error: string, description: string) {
  json(res, status, { error, error_description: description });
}
function validRedirectUri(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.hash) return false;
    return url.protocol === 'https:' ||
      (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]'));
  } catch { return false; }
}
function appendQuery(uri: string, values: Record<string, string>) {
  const target = new URL(uri);
  for (const [key, value] of Object.entries(values)) target.searchParams.set(key, value);
  return target.toString();
}

export function oauthMetadata() {
  const base = issuer();
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    revocation_endpoint: `${base}/oauth/revoke`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code'],
    token_endpoint_auth_methods_supported: ['none'],
    code_challenge_methods_supported: ['S256'],
    scopes_supported: ['not3metq.profile.read', 'not3metq.integrations.read'],
  };
}

export function protectedResourceMetadata() {
  const base = issuer();
  return {
    resource: `${base}/mcp`,
    authorization_servers: [base],
    bearer_methods_supported: ['header'],
    scopes_supported: ['not3metq.profile.read', 'not3metq.integrations.read'],
  };
}

export async function registerOAuthClient(req: Request, res: Response) {
  const body = req.body ?? {};
  const redirectUris = body.redirect_uris;
  if (!Array.isArray(redirectUris) || redirectUris.length < 1 || redirectUris.length > 10 ||
      !redirectUris.every(validRedirectUri) || new Set(redirectUris).size !== redirectUris.length) {
    oauthError(res, 400, 'invalid_client_metadata', 'redirect_uris must contain 1–10 unique HTTPS or loopback URLs.');
    return;
  }
  if (body.token_endpoint_auth_method !== undefined && body.token_endpoint_auth_method !== 'none') {
    oauthError(res, 400, 'invalid_client_metadata', 'Only public clients using token_endpoint_auth_method=none are supported.');
    return;
  }
  const clientId = `ntq_client_${createOpaqueSecret(24)}`;
  const name = typeof body.client_name === 'string' && body.client_name.trim()
    ? body.client_name.trim().slice(0, 120) : 'ChatGPT MCP Client';
  try {
    await db.insert(oauthClients).values({
      clientId, clientName: name, redirectUris: JSON.stringify(redirectUris),
      tokenEndpointAuthMethod: 'none',
    });
    json(res, 201, {
      client_id: clientId, client_name: name, redirect_uris: redirectUris,
      token_endpoint_auth_method: 'none', grant_types: ['authorization_code'],
      response_types: ['code'], client_id_issued_at: Math.floor(Date.now() / 1000),
    });
  } catch {
    oauthError(res, 503, 'server_error', 'Client registration is temporarily unavailable.');
  }
}

export async function beginOAuthAuthorization(req: Request, res: Response) {
  const { response_type, client_id, redirect_uri, scope, state, code_challenge, code_challenge_method } = req.query;
  if (response_type !== 'code' || typeof client_id !== 'string' || typeof redirect_uri !== 'string' ||
      typeof scope !== 'string' || typeof state !== 'string' || typeof code_challenge !== 'string' ||
      code_challenge_method !== 'S256' || state.length < 16 || state.length > 512 ||
      !isValidPkceChallenge(code_challenge)) {
    oauthError(res, 400, 'invalid_request', 'A valid authorization-code request with PKCE S256 and state is required.');
    return;
  }
  const scopes = parseOAuthScopes(scope);
  if (!scopes) { oauthError(res, 400, 'invalid_scope', 'One or more requested scopes are not supported.'); return; }
  const [client] = await db.select().from(oauthClients).where(eq(oauthClients.clientId, client_id)).limit(1);
  if (!client) { oauthError(res, 400, 'invalid_client', 'The OAuth client is not registered.'); return; }
  let registered: unknown;
  try { registered = JSON.parse(client.redirectUris); } catch { registered = null; }
  if (!Array.isArray(registered) || !registered.includes(redirect_uri)) {
    oauthError(res, 400, 'invalid_request', 'The redirect URI does not exactly match the registered client URI.');
    return;
  }
  const consent = new URL('/oauth/consent', issuer());
  consent.searchParams.set('client_id', client_id);
  consent.searchParams.set('client_name', client.clientName);
  consent.searchParams.set('redirect_uri', redirect_uri);
  consent.searchParams.set('scope', scopesText(scopes));
  consent.searchParams.set('state', state);
  consent.searchParams.set('code_challenge', code_challenge);
  consent.searchParams.set('code_challenge_method', 'S256');
  res.redirect(302, consent.toString());
}

export async function approveOAuthAuthorization(req: AuthRequest, res: Response) {
  const body = req.body ?? {};
  const { client_id, redirect_uri, scope, state, code_challenge } = body;
  if (typeof client_id !== 'string' || typeof redirect_uri !== 'string' ||
      typeof scope !== 'string' || typeof state !== 'string' || typeof code_challenge !== 'string' ||
      state.length < 16 || state.length > 512 || !isValidPkceChallenge(code_challenge)) {
    oauthError(res, 400, 'invalid_request', 'Authorization request is invalid.');
    return;
  }
  const scopes = parseOAuthScopes(scope);
  if (!scopes) { oauthError(res, 400, 'invalid_scope', 'Requested scopes are not supported.'); return; }
  const [client] = await db.select().from(oauthClients).where(eq(oauthClients.clientId, client_id)).limit(1);
  if (!client) { oauthError(res, 400, 'invalid_client', 'The OAuth client is not registered.'); return; }
  let registered: unknown;
  try { registered = JSON.parse(client.redirectUris); } catch { registered = null; }
  if (!Array.isArray(registered) || !registered.includes(redirect_uri)) {
    oauthError(res, 400, 'invalid_request', 'The redirect URI does not exactly match the registered client URI.');
    return;
  }
  const code = createOpaqueSecret(32);
  try {
    await db.insert(oauthAuthorizationCodes).values({
      codeHash: sha256Hex(code), clientId: client_id, userUid: req.dbUser!.uid,
      redirectUri: redirect_uri, scopes: scopesText(scopes),
      codeChallenge: code_challenge, codeChallengeMethod: 'S256',
      expiresAt: new Date(Date.now() + 5 * 60_000),
    });
    json(res, 200, { redirect_url: appendQuery(redirect_uri, { code, state }) });
  } catch {
    oauthError(res, 503, 'server_error', 'Could not create the authorization code.');
  }
}

export async function denyOAuthAuthorization(req: Request, res: Response) {
  const { client_id, redirect_uri, state } = req.body ?? {};
  if (typeof client_id !== 'string' || typeof redirect_uri !== 'string' ||
      typeof state !== 'string' || state.length < 16 || state.length > 512) {
    oauthError(res, 400, 'invalid_request', 'A client ID, validated redirect URI, and state are required.');
    return;
  }
  const [client] = await db.select().from(oauthClients).where(eq(oauthClients.clientId, client_id)).limit(1);
  if (!client) { oauthError(res, 400, 'invalid_client', 'The OAuth client is not registered.'); return; }
  let registered: unknown;
  try { registered = JSON.parse(client.redirectUris); } catch { registered = null; }
  if (!Array.isArray(registered) || !registered.includes(redirect_uri)) {
    oauthError(res, 400, 'invalid_request', 'The redirect URI does not exactly match the registered client URI.');
    return;
  }
  json(res, 200, { redirect_url: appendQuery(redirect_uri, { error: 'access_denied', state }) });
}

export async function exchangeOAuthToken(req: Request, res: Response) {
  const body = req.body ?? {};
  const { grant_type, code, redirect_uri, client_id, code_verifier } = body;
  if (grant_type !== 'authorization_code' || typeof code !== 'string' ||
      typeof redirect_uri !== 'string' || typeof client_id !== 'string' ||
      typeof code_verifier !== 'string' || !isValidPkceVerifier(code_verifier)) {
    oauthError(res, 400, 'invalid_request', 'A valid authorization-code grant and PKCE verifier are required.');
    return;
  }
  try {
    const now = new Date();
    const [candidate] = await db.select().from(oauthAuthorizationCodes).where(and(
      eq(oauthAuthorizationCodes.codeHash, sha256Hex(code)),
      eq(oauthAuthorizationCodes.clientId, client_id),
      eq(oauthAuthorizationCodes.redirectUri, redirect_uri),
      isNull(oauthAuthorizationCodes.consumedAt),
      gt(oauthAuthorizationCodes.expiresAt, now),
    )).limit(1);
    if (!candidate || candidate.codeChallengeMethod !== 'S256' ||
        !safeEqualText(candidate.codeChallenge, createPkceS256Challenge(code_verifier))) {
      oauthError(res, 400, 'invalid_grant', 'Authorization code is invalid, expired, already used, or PKCE verification failed.');
      return;
    }
    // Consume only after PKCE passes; the conditional update makes replay atomic.
    const [record] = await db.update(oauthAuthorizationCodes).set({ consumedAt: now })
      .where(and(eq(oauthAuthorizationCodes.id, candidate.id), isNull(oauthAuthorizationCodes.consumedAt)))
      .returning();
    if (!record) {
      oauthError(res, 400, 'invalid_grant', 'Authorization code has already been used.');
      return;
    }
    const accessToken = `ntq_oauth_${createOpaqueSecret(32)}`;
    const expiresIn = 3600;
    await db.insert(oauthAccessTokens).values({
      tokenHash: sha256Hex(accessToken), clientId: client_id, userUid: record.userUid,
      scopes: record.scopes, expiresAt: new Date(Date.now() + expiresIn * 1000),
    });
    json(res, 200, {
      access_token: accessToken, token_type: 'Bearer', expires_in: expiresIn,
      scope: record.scopes,
    });
  } catch {
    oauthError(res, 503, 'server_error', 'Token exchange is temporarily unavailable.');
  }
}

export async function revokeOAuthToken(req: Request, res: Response) {
  const token = req.body?.token;
  if (typeof token !== 'string' || token.length > 256) { json(res, 200, {}); return; }
  try {
    await db.update(oauthAccessTokens).set({ revokedAt: new Date() })
      .where(and(eq(oauthAccessTokens.tokenHash, sha256Hex(token)), isNull(oauthAccessTokens.revokedAt)));
  } catch {
    oauthError(res, 503, 'server_error', 'Token revocation is temporarily unavailable.');
    return;
  }
  json(res, 200, {});
}

export async function authenticateOAuthBearer(raw: string) {
  if (!/^ntq_oauth_[A-Za-z0-9_-]{30,}$/.test(raw) || raw.length > 128) return null;
  const [token] = await db.select().from(oauthAccessTokens).where(and(
    eq(oauthAccessTokens.tokenHash, sha256Hex(raw)),
    isNull(oauthAccessTokens.revokedAt),
    gt(oauthAccessTokens.expiresAt, new Date()),
  )).limit(1);
  if (!token) return null;
  return { userUid: token.userUid, scopes: token.scopes.split(/\s+/).filter(Boolean), rateLimited: false };
}

export async function listConnectedOAuthApps(req: AuthRequest, res: Response) {
  try {
    const rows = await db.select({
      id: oauthAccessTokens.id,
      clientId: oauthAccessTokens.clientId,
      clientName: oauthClients.clientName,
      scopes: oauthAccessTokens.scopes,
      createdAt: oauthAccessTokens.createdAt,
      expiresAt: oauthAccessTokens.expiresAt,
      revokedAt: oauthAccessTokens.revokedAt,
    }).from(oauthAccessTokens)
      .innerJoin(oauthClients, eq(oauthAccessTokens.clientId, oauthClients.clientId))
      .where(eq(oauthAccessTokens.userUid, req.dbUser!.uid));
    json(res, 200, { connections: rows });
  } catch {
    oauthError(res, 503, 'server_error', 'Connected apps are temporarily unavailable.');
  }
}

export async function revokeConnectedOAuthApp(req: AuthRequest, res: Response) {
  const id = Number.parseInt(String(req.params['id']), 10);
  if (!Number.isSafeInteger(id) || id <= 0) {
    oauthError(res, 400, 'invalid_request', 'Invalid connected app identifier.');
    return;
  }
  try {
    const [revoked] = await db.update(oauthAccessTokens).set({ revokedAt: new Date() })
      .where(and(
        eq(oauthAccessTokens.id, id),
        eq(oauthAccessTokens.userUid, req.dbUser!.uid),
        isNull(oauthAccessTokens.revokedAt),
      )).returning({ id: oauthAccessTokens.id });
    if (!revoked) { oauthError(res, 404, 'not_found', 'Active connected app token not found.'); return; }
    json(res, 200, { revoked: true });
  } catch {
    oauthError(res, 503, 'server_error', 'Could not revoke this connected app.');
  }
}
