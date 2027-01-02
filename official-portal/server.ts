import { oauthMetadata, protectedResourceMetadata, registerOAuthClient, beginOAuthAuthorization, approveOAuthAuthorization, denyOAuthAuthorization, exchangeOAuthToken, revokeOAuthToken, listConnectedOAuthApps, revokeConnectedOAuthApp } from './src/lib/oauth-server.ts';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { hasEnvAdminAllowlist } from './src/lib/admin-auth.ts';
import { isActivationSecretConfigured } from './src/lib/activation-code.ts';
import { MAX_PROOF_FILE_BYTES, validateProofImageBuffer } from './src/lib/file-validation.ts';
import { fetchLatestGitHubRelease } from './src/lib/github-release.ts';
import {
  announcementSchema,
  releaseSettingsSchema,
  reviewSubmissionSchema,
  revokeCodeSchema,
  submitProofSchema,
  updateProfileSchema,
} from './src/lib/validation.ts';
import {
  claimInitialAdminIfNone,
  createDevicePairing,
  checkDevicePairingStorage,
  approveDevicePairing,
  pollDevicePairing,
  listConnectedDevices,
  revokeConnectedDevice,
  validateConnectedDeviceToken,
  revokeConnectedDeviceToken,
  countAdmins,
  createAnnouncementAdmin,
  createProofSubmission,
  deleteAnnouncementAdmin,
  deleteUserProofFile,
  getActiveAnnouncements,
  getAdminOverviewData,
  getNotificationsForUser,
  getPortalSettings,
  getPrivateProofFileForUser,
  getUserPremiumState,
  markAllNotificationsRead,
  reviewProofSubmissionTransaction,
  revokeActivationCodeTransaction,
  savePortalSettings,
  updateAnnouncementStatusAdmin,
  updateUserDisplayName,
} from './src/db/queries.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PROOF_FILE_BYTES,
    files: 1,
  },
});

const youtubeThumbnailUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png') {
      callback(new Error('YouTube thumbnails must be JPEG or PNG images.'));
      return;
    }
    callback(null, true);
  },
});

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));

  // OAuth 2.1 / PKCE endpoints. The consent POST is protected by the existing auth + MFA middleware.
  app.get('/.well-known/oauth-authorization-server', (_req, res) => res.setHeader('Cache-Control', 'public, max-age=300').json(oauthMetadata()));
  app.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'], (_req, res) => res.setHeader('Cache-Control', 'public, max-age=300').json(protectedResourceMetadata()));
  app.post(['/oauth/register', '/api/oauth/register'], registerOAuthClient);
  app.get('/oauth/authorize', beginOAuthAuthorization);
  app.post('/api/oauth/approve', requireAuth, approveOAuthAuthorization);
  app.get('/api/oauth/connections', requireAuth, listConnectedOAuthApps);
  app.delete('/api/oauth/connections/:id', requireAuth, revokeConnectedOAuthApp);
  app.post('/api/oauth/deny', denyOAuthAuthorization);
  app.post(['/oauth/token', '/api/oauth/token'], exchangeOAuthToken);
  app.post(['/oauth/revoke', '/api/oauth/revoke'], revokeOAuthToken);

  // Remote MCP endpoint. Authentication is a per-user NOT3METQ developer key;
  // handlers expose only the read scopes explicitly granted to that key.
  app.post('/mcp', async (req, res) => {
    const { handleMcpRequest } = await import('./src/lib/mcp-server.ts');
    await handleMcpRequest(req, res);
  });

  // Vercel may invoke the Express entrypoint directly for rewritten /api/v1/*
  // requests instead of passing through api/[...path].ts. Normalize that
  // internal prefix here as well so the public /v1 routes always match.
  app.use((req, _res, next) => {
    if (/^\/api\/v1(?:\/|$)/.test(req.url)) {
      req.url = req.url.replace(/^\/api(?=\/v1(?:\/|$))/, '');
      req.originalUrl = req.url;
    }
    next();
  });

  app.get('/api/health', async (req, res) => {
    // Vercel maps the nested readiness URL onto this known-good function route.
    if (req.query['readiness'] === '1') {
      try {
        await checkDevicePairingStorage();
        res.json({ status: 'ready', database: 'connected', devicePairing: 'ready' });
      } catch (error) {
        console.error('Readiness check failed:', error);
        res.status(503).json({ status: 'not_ready', database: 'unavailable' });
      }
      return;
    }
    res.json({
      status: 'ok',
      service: 'NOT3METQ Official Portal',
      timestamp: new Date().toISOString(),
    });
  });

  // Public portal config & release metadata (no user PII, no fabricated release data)
  app.get('/api/release/latest', async (req, res) => {
    try {
      const refresh = req.query['refresh'] === '1';
      const [release, settings] = await Promise.all([
        fetchLatestGitHubRelease(refresh),
        getPortalSettings(),
      ]);
      res.json({
        release,
        displaySettings: {
          customBannerNote: settings.customBannerNote,
          showAssets: settings.showAssets,
          showNotesPreview: settings.showNotesPreview,
          onekeyLaunchLabel: settings.onekeyLaunchLabel,
          terminalLaunchLabel: settings.terminalLaunchLabel,
          ownerBio: settings.ownerBio,
          ownerContactEmail: settings.ownerContactEmail,
        },
      });
    } catch (error) {
      console.error('Failed to serve latest release:', error);
      res.status(500).json({ error: 'Unable to load release information.' });
    }
  });


  app.get('/api/health/ready', async (_req, res) => {
    try {
      await checkDevicePairingStorage();
      res.json({ status: 'ready', database: 'connected', devicePairing: 'ready' });
    } catch (error) {
      console.error('Readiness check failed:', error);
      res.status(503).json({ status: 'not_ready', database: 'unavailable' });
    }
  });

  // Reports only whether server-side OAuth configuration is present; never returns credentials.
  app.get('/api/integrations/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { getIntegrationConfiguration } = await import('./src/lib/integration-config.ts');
      const { getIntegrationConnections } = await import('./src/db/queries.ts');
      const configuration = getIntegrationConfiguration();
      const connections = await getIntegrationConnections(req.dbUser!.uid);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        ...configuration,
        connections: connections.map((connection) => ({
          provider: connection.provider,
          accountLabel: connection.accountLabel,
          scopes: connection.scopes,
          expiresAt: connection.expiresAt,
          updatedAt: connection.updatedAt,
        })),
      });
    } catch (error) {
      console.error('Integration configuration status failed:', error);
      res.status(500).json({ error: 'Unable to load integration configuration status.' });
    }
  });


  // Mandatory account two-step verification. Setup endpoints remain available until enrollment completes.
  app.get('/api/security/mfa/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { getMfaStatus } = await import('./src/lib/account-mfa.ts');
      res.setHeader('Cache-Control', 'no-store');
      res.json(await getMfaStatus(req.dbUser!.uid));
    } catch (error) {
      console.error('MFA status failed:', error);
      res.status(503).json({ error: 'Account security storage is not ready. Apply migration 0005.' });
    }
  });


  app.post('/api/security/mfa/remind', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { deferMfaReminder } = await import('./src/lib/account-mfa.ts');
      const remindAt = await deferMfaReminder(req.dbUser!.uid);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ remindAt });
    } catch (error) {
      res.status(403).json({ error: error instanceof Error ? error.message : 'Reminder could not be scheduled.' });
    }
  });

  app.post('/api/security/mfa/logout', requireAuth, (_req, res) => {
    res.setHeader('Set-Cookie', 'not3metq_mfa=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    res.json({ cleared: true });
  });

  app.post('/api/security/mfa/login/verify', requireAuth, async (req: AuthRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    try {
      const { verifyMfaLoginCode, verifyMfaRecoveryCode, createMfaSession } = await import('./src/lib/account-mfa.ts');
      const verified = await verifyMfaLoginCode(req.dbUser!.uid, code) || await verifyMfaRecoveryCode(req.dbUser!.uid, code);
      if (!verified) { res.status(400).json({ error: 'Authenticator or recovery code is invalid.' }); return; }
      const token = createMfaSession(req.dbUser!.uid);
      res.setHeader('Set-Cookie', 'not3metq_mfa=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200');
      res.setHeader('Cache-Control', 'no-store');
      res.json({ verified: true });
    } catch (error) {
      res.status(503).json({ error: 'Could not verify the authenticator challenge.' });
    }
  });

  app.post('/api/security/mfa/email-code', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { sendMfaEmailCode } = await import('./src/lib/account-mfa.ts');
      await sendMfaEmailCode(req.dbUser!.uid, req.dbUser!.email);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ sent: true, message: 'Verification code sent to your account email.' });
    } catch (error) {
      res.status(503).json({ error: error instanceof Error ? error.message : 'Email verification could not be sent.' });
    }
  });
  app.post('/api/security/mfa/verify-email', requireAuth, async (req: AuthRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    try {
      const { verifyMfaEmailCode } = await import('./src/lib/account-mfa.ts');
      const verified = await verifyMfaEmailCode(req.dbUser!.uid, code);
      if (!verified) { res.status(400).json({ error: 'Incorrect or expired email code. Check your inbox and try again.' }); return; }
      res.json({ verified: true });
    } catch (error) {
      res.status(503).json({ error: error instanceof Error ? error.message : 'Email code verification failed.' });
    }
  });
  app.post('/api/security/mfa/authenticator/start', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { beginAuthenticatorSetup } = await import('./src/lib/account-mfa.ts');
      const setup = await beginAuthenticatorSetup(req.dbUser!.uid, req.dbUser!.email);
      res.setHeader('Cache-Control', 'no-store');
      res.json(setup);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Authenticator setup could not start.' });
    }
  });
  app.post('/api/security/mfa/authenticator/confirm', requireAuth, async (req: AuthRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    try {
      const { confirmAuthenticatorSetup } = await import('./src/lib/account-mfa.ts');
      const recoveryCodes = await confirmAuthenticatorSetup(req.dbUser!.uid, code);
      if (!recoveryCodes) { res.status(400).json({ error: 'The authenticator code is invalid or expired. Enter the current six-digit code.' }); return; }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ enabled: true, recoveryCodes });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Authenticator verification failed.' });
    }
  });

  app.post('/api/security/mfa/recovery/regenerate', requireAuth, async (req: AuthRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    try {
      const { regenerateRecoveryCodes } = await import('./src/lib/account-mfa.ts');
      const recoveryCodes = await regenerateRecoveryCodes(req.dbUser!.uid, code);
      if (!recoveryCodes) { res.status(400).json({ error: 'Authenticator code did not match. Recovery codes were not changed.' }); return; }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ recoveryCodes });
    } catch {
      res.status(503).json({ error: 'Could not regenerate recovery codes.' });
    }
  });

  app.post('/api/security/mfa/recovery/acknowledge', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { acknowledgeRecoveryCodes, createMfaSession } = await import('./src/lib/account-mfa.ts');
      const complete = await acknowledgeRecoveryCodes(req.dbUser!.uid);
      if (!complete) { res.status(400).json({ error: 'Save your recovery codes before finishing setup.' }); return; }
      const token = createMfaSession(req.dbUser!.uid);
      res.setHeader('Set-Cookie', 'not3metq_mfa=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200');
      res.json({ complete: true });
    } catch (error) {
      res.status(503).json({ error: 'Could not finalize two-step verification.' });
    }
  });

  // Developer API key management: keys are user-owned and never expose provider tokens.
  app.get('/api/developer/keys', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { listDeveloperApiKeys } = await import('./src/lib/developer-api-keys.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ keys: await listDeveloperApiKeys(req.dbUser!.uid) });
    } catch (error) {
      console.error('Developer API key listing failed:', error);
      res.status(500).json({ error: 'Unable to load developer API keys.' });
    }
  });

  app.post('/api/developer/keys', requireAuth, async (req: AuthRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name : '';
    const scopes = req.body?.scopes;
    if (!Array.isArray(scopes) || scopes.length > 10 || scopes.some((scope: unknown) => typeof scope !== 'string')) {
      res.status(400).json({ error: 'Choose valid API permissions.' }); return;
    }
    try {
      const { createDeveloperApiKey } = await import('./src/lib/developer-api-keys.ts');
      const created = await createDeveloperApiKey(req.dbUser!.uid, name, scopes);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ key: created });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to create API key.' });
    }
  });

  app.delete('/api/developer/keys/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params['id']);
    if (!Number.isSafeInteger(id) || id < 1) { res.status(400).json({ error: 'Invalid API key ID.' }); return; }
    try {
      const { revokeDeveloperApiKey } = await import('./src/lib/developer-api-keys.ts');
      const revoked = await revokeDeveloperApiKey(req.dbUser!.uid, id);
      res.json({ revoked });
    } catch (error) {
      console.error('Developer API key revocation failed:', error);
      res.status(500).json({ error: 'Unable to revoke API key.' });
    }
  });

  // Public developer gateway. Every request is bound to the key owner's OAuth connections.
  async function authenticateGateway(req: Request, res: Response): Promise<{ userUid: string; scopes: string[] } | null> {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Bearer ')) { res.status(401).json({ error: 'Provide Authorization: Bearer ntq_live_…' }); return null; }
    try {
      const { authenticateDeveloperApiKey } = await import('./src/lib/developer-api-keys.ts');
      const key = await authenticateDeveloperApiKey(header.slice(7).trim());
      if (!key) { res.status(401).json({ error: 'Invalid or revoked NOT3METQ API key.' }); return null; }
      const { isMfaComplete, isMfaEnforcementActive } = await import('./src/lib/account-mfa.ts');
      if (isMfaEnforcementActive() && !(await isMfaComplete(key.userUid))) { res.status(403).json({ error: 'The API key owner must complete mandatory NOT3METQ two-step verification.', code: 'MFA_REQUIRED' }); return null; }
      if (key.rateLimited) { res.setHeader('Retry-After', '60'); res.status(429).json({ error: 'API key request limit exceeded. Limit: 60 requests per fixed 60-second window.' }); return null; }
      return key;
    } catch (error) {
      console.error('Developer API key authentication failed:', error);
      res.status(503).json({ error: 'Developer API authentication is temporarily unavailable.' }); return null;
    }
  }

  function requireGatewayScope(res: Response, scopes: string[], required: string): boolean {
    if (!scopes.includes(required)) { res.status(403).json({ error: 'API key is missing required scope.', requiredScope: required }); return false; }
    return true;
  }

  app.get('/v1/me', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'google.profile.read')) return;
    try {
      const { getIntegrationConnections } = await import('./src/db/queries.ts');
      const { getGoogleAccessToken } = await import('./src/lib/integration-oauth.ts');
      const [connections, accessToken] = await Promise.all([
        getIntegrationConnections(key.userUid),
        getGoogleAccessToken(key.userUid),
      ]);
      const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!profileResponse.ok) { res.status(502).json({ error: 'Google profile provider request failed.' }); return; }
      const profile = await profileResponse.json();
      res.setHeader('Cache-Control', 'no-store');
      res.json({ user: profile, connectedProviders: connections.map((item) => ({ provider: item.provider, accountLabel: item.accountLabel, scopes: item.scopes })) });
    } catch { res.status(500).json({ error: 'Unable to load connected account information.' }); }
  });

  app.get('/v1/github/profile', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'github.profile.read')) return;
    try {
      const { getGitHubAccessToken } = await import('./src/lib/integration-oauth.ts');
      const accessToken = await getGitHubAccessToken(key.userUid);
      const response = await fetch('https://api.github.com/user', {
        headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      });
      if (!response.ok) { res.status(502).json({ error: 'GitHub profile provider request failed.' }); return; }
      const profile = await response.json();
      res.setHeader('Cache-Control', 'no-store'); res.json({ profile });
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load GitHub profile.' }); }
  });

  app.get('/v1/youtube/analytics', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'youtube.analytics.read')) return;
    const startDate = typeof req.query['startDate'] === 'string' ? req.query['startDate'] : '';
    const endDate = typeof req.query['endDate'] === 'string' ? req.query['endDate'] : '';
    const validDate = (value: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const parsed = new Date(value + 'T00:00:00.000Z'); return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; };
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) { res.status(400).json({ error: 'Provide valid startDate and endDate in YYYY-MM-DD format.' }); return; }
    try {
      const { getYouTubeAnalytics } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'no-store'); res.json(await getYouTubeAnalytics(key.userUid, startDate, endDate));
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube analytics.' }); }
  });

  app.get('/v1/youtube/playlists', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'youtube.playlists.read')) return;
    try {
      const { listYouTubePlaylists } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'no-store'); res.json(await listYouTubePlaylists(key.userUid));
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube playlists.' }); }
  });

  app.get('/v1/youtube/videos/:id/comments', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'youtube.comments.read')) return;
    const videoId = String(req.params['id'] ?? '');
    const pageToken = typeof req.query['pageToken'] === 'string' ? req.query['pageToken'] : undefined;
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId) || (pageToken && pageToken.length > 2048)) { res.status(400).json({ error: 'Invalid video ID or page token.' }); return; }
    try {
      const { listYouTubeComments } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'no-store'); res.json(await listYouTubeComments(key.userUid, videoId, pageToken));
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube comments.' }); }
  });

  app.get('/v1/youtube/channel', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'youtube.channel.read')) return;
    try {
      const { getYouTubeChannel } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'no-store'); res.json({ channel: await getYouTubeChannel(key.userUid) });
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube channel.' }); }
  });

  app.get('/v1/youtube/videos', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'youtube.videos.read')) return;
    const pageToken = typeof req.query['pageToken'] === 'string' ? req.query['pageToken'] : undefined;
    if (pageToken && pageToken.length > 2048) { res.status(400).json({ error: 'Invalid page token.' }); return; }
    try {
      const { listYouTubeVideos } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'no-store'); res.json(await listYouTubeVideos(key.userUid, pageToken));
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube videos.' }); }
  });

  app.patch('/v1/youtube/videos/:id', async (req, res) => {
    const key = await authenticateGateway(req, res); if (!key) return;
    if (!requireGatewayScope(res, key.scopes, 'youtube.videos.write')) return;
    const videoId = String(req.params['id'] ?? ''); const body = req.body ?? {};
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId) || body.confirm !== true ||
      (body.title !== undefined && (typeof body.title !== 'string' || body.title.length < 1 || body.title.length > 100)) ||
      (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 5000)) ||
      (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > 500 || body.tags.some((tag: unknown) => typeof tag !== 'string' || tag.length > 100))) ||
      (body.categoryId !== undefined && (typeof body.categoryId !== 'string' || !/^\d{1,3}$/.test(body.categoryId))) ||
      (body.privacyStatus !== undefined && !['private', 'unlisted', 'public'].includes(body.privacyStatus)) ||
      (body.privacyStatus !== undefined && body.privacyStatus !== 'private' && body.confirmPublish !== true) ||
      !['title', 'description', 'tags', 'categoryId', 'privacyStatus'].some((field) => body[field] !== undefined)) {
      res.status(400).json({ error: 'Valid video metadata and confirm=true are required. Visibility changes to public/unlisted also need confirmPublish=true.' }); return;
    }
    try {
      const { updateYouTubeVideo } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'no-store'); res.json({ video: await updateYouTubeVideo(key.userUid, videoId, body) });
    } catch (error) { res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to update YouTube video.' }); }
  });

  // OAuth connect and callback endpoints. Provider credentials and tokens remain server-side.
  const oauthProviders = ['google', 'github'] as const;
  type OAuthProvider = typeof oauthProviders[number];
  for (const provider of oauthProviders) {
    app.get(`/api/integrations/${provider}/connect`, requireAuth, async (req: AuthRequest, res) => {
      try {
        if (!req.dbUser) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }
        const { beginOAuth } = await import('./src/lib/integration-oauth.ts');
        const authorizationUrl = await beginOAuth(provider, req.dbUser.uid);
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({ authorizationUrl });
      } catch (error) {
        console.error(`OAuth ${provider} start failed:`, error);
        res.status(503).json({ error: 'Unable to start provider authorization. Check server configuration and database migration.' });
      }
    });

    app.get(`/api/integrations/${provider}/callback`, async (req, res) => {
      const state = typeof req.query['state'] === 'string' ? req.query['state'] : '';
      const code = typeof req.query['code'] === 'string' ? req.query['code'] : '';
      const providerError = typeof req.query['error'] === 'string' ? req.query['error'] : '';
      if (providerError || !state || !code) {
        res.redirect(303, `/?integration=error&provider=${provider}`);
        return;
      }
      try {
        const { finishOAuth } = await import('./src/lib/integration-oauth.ts');
        await finishOAuth(provider, state, code);
        res.redirect(303, `/?integration=connected&provider=${provider}`);
      } catch (error) {
        console.error(`OAuth ${provider} callback failed:`, error);
        res.redirect(303, `/?integration=error&provider=${provider}`);
      }
    });
  }

  // YouTube Data API actions are scoped to the authenticated user's encrypted Google OAuth connection.
  app.post('/api/youtube/uploads/session', requireAuth, async (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const validSize = Number.isSafeInteger(body.fileSizeBytes) && body.fileSizeBytes > 0 && body.fileSizeBytes <= 256 * 1024 * 1024 * 1024;
    const validMime = typeof body.mimeType === 'string' && /^video\/[a-z0-9.+-]+$/i.test(body.mimeType);
    if (body.confirmUpload !== true || typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.length > 100 ||
      typeof body.description !== 'string' || body.description.length > 5000 ||
      typeof body.categoryId !== 'string' || !/^\d{1,3}$/.test(body.categoryId) ||
      !['private', 'unlisted', 'public'].includes(body.privacyStatus) || !validMime || !validSize ||
      (body.privacyStatus !== 'private' && body.confirmPublish !== true)) {
      res.status(400).json({ error: 'Invalid upload metadata. Confirm the upload explicitly; public or unlisted uploads need a separate publish confirmation.' }); return;
    }
    try {
      const { createYouTubeUploadSession } = await import('./src/lib/youtube-api.ts');
      const result = await createYouTubeUploadSession(req.dbUser!.uid, {
        title: body.title.trim(),
        description: body.description,
        categoryId: body.categoryId,
        privacyStatus: body.privacyStatus,
        mimeType: body.mimeType,
        fileSizeBytes: body.fileSizeBytes,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to create YouTube upload session.' });
    }
  });

  app.post('/api/youtube/videos/:id/thumbnail', requireAuth, (req, res, next) => {
    youtubeThumbnailUpload.single('thumbnail')(req, res, (error: unknown) => {
      if (error) {
        res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid thumbnail upload.' });
        return;
      }
      next();
    });
  }, async (req: AuthRequest, res) => {
    const videoId = String(req.params['id'] ?? '');
    const file = req.file;
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId) || !file || req.body?.confirm !== 'true') {
      res.status(400).json({ error: 'A valid video ID, JPEG/PNG thumbnail under 2 MB, and explicit confirmation are required.' });
      return;
    }
    try {
      const { setYouTubeThumbnail } = await import('./src/lib/youtube-api.ts');
      const mimeType = file.mimetype as 'image/jpeg' | 'image/png';
      const result = await setYouTubeThumbnail(req.dbUser!.uid, videoId, file.buffer, mimeType);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ thumbnail: result });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to update YouTube thumbnail.' });
    }
  });

  app.get('/api/youtube/channel', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { getYouTubeChannel } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ channel: await getYouTubeChannel(req.dbUser!.uid) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube channel.' });
    }
  });

  app.get('/api/youtube/videos', requireAuth, async (req: AuthRequest, res) => {
    const pageToken = typeof req.query['pageToken'] === 'string' ? req.query['pageToken'] : undefined;
    if (pageToken && pageToken.length > 2048) { res.status(400).json({ error: 'Invalid page token.' }); return; }
    try {
      const { listYouTubeVideos } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(await listYouTubeVideos(req.dbUser!.uid, pageToken));
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube videos.' });
    }
  });

  app.get('/api/youtube/analytics', requireAuth, async (req: AuthRequest, res) => {
    const startDate = typeof req.query['startDate'] === 'string' ? req.query['startDate'] : '';
    const endDate = typeof req.query['endDate'] === 'string' ? req.query['endDate'] : '';
    const validDate = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    };
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate || endDate > new Date().toISOString().slice(0, 10)) {
      res.status(400).json({ error: 'Provide valid analytics startDate and endDate in YYYY-MM-DD format.' }); return;
    }
    try {
      const { getYouTubeAnalytics } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(await getYouTubeAnalytics(req.dbUser!.uid, startDate, endDate));
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube analytics.' });
    }
  });

  app.get('/api/youtube/playlists', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { listYouTubePlaylists } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(await listYouTubePlaylists(req.dbUser!.uid));
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load YouTube playlists.' });
    }
  });

  app.get('/api/youtube/videos/:id/comments', requireAuth, async (req: AuthRequest, res) => {
    const videoId = String(req.params['id'] ?? '');
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId)) { res.status(400).json({ error: 'Invalid video ID.' }); return; }
    try {
      const { listYouTubeComments } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(await listYouTubeComments(req.dbUser!.uid, videoId));
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load comments.' });
    }
  });

  app.patch('/api/youtube/videos/:id', requireAuth, async (req: AuthRequest, res) => {
    const videoId = String(req.params['id'] ?? '');
    const body = req.body ?? {};
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId) ||
      (body.title !== undefined && (typeof body.title !== 'string' || body.title.length < 1 || body.title.length > 100)) ||
      (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 5000)) ||
      (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > 500 || body.tags.some((tag: unknown) => typeof tag !== 'string' || tag.length > 100))) ||
      (body.categoryId !== undefined && (typeof body.categoryId !== 'string' || !/^\d{1,3}$/.test(body.categoryId))) ||
      (body.privacyStatus !== undefined && !['private', 'unlisted', 'public'].includes(body.privacyStatus)) ||
      (body.privacyStatus !== undefined && body.privacyStatus !== 'private' && body.confirmPublish !== true)) {
      res.status(400).json({ error: 'Invalid YouTube video update.' }); return;
    }
    if (!['title', 'description', 'tags', 'categoryId', 'privacyStatus'].some((key) => body[key] !== undefined)) {
      res.status(400).json({ error: 'Provide at least one field to update.' }); return;
    }
    try {
      const { updateYouTubeVideo } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ video: await updateYouTubeVideo(req.dbUser!.uid, videoId, body) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to update YouTube video.' });
    }
  });

  app.delete('/api/youtube/videos/:id', requireAuth, async (req: AuthRequest, res) => {
    const videoId = String(req.params['id'] ?? '');
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(videoId) || req.body?.confirm !== true) {
      res.status(400).json({ error: 'A valid video ID and explicit confirm=true are required.' }); return;
    }
    try {
      const { deleteYouTubeVideo } = await import('./src/lib/youtube-api.ts');
      await deleteYouTubeVideo(req.dbUser!.uid, videoId);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ deleted: true });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to delete YouTube video.' });
    }
  });

  app.post('/api/youtube/playlists', requireAuth, async (req: AuthRequest, res) => {
    const body = req.body ?? {};
    if (body.confirmCreate !== true || typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.length > 150 ||
      typeof body.description !== 'string' || body.description.length > 5000 ||
      !['private', 'unlisted', 'public'].includes(body.privacyStatus) ||
      (body.privacyStatus !== 'private' && body.confirmPublish !== true)) {
      res.status(400).json({ error: 'Invalid playlist metadata. Confirm creation explicitly; public or unlisted playlists need a separate publish confirmation.' }); return;
    }
    try {
      const { createYouTubePlaylist } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(201).json({ playlist: await createYouTubePlaylist(req.dbUser!.uid, {
        title: body.title.trim(),
        description: body.description,
        privacyStatus: body.privacyStatus,
      }) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to create YouTube playlist.' });
    }
  });

  app.get('/api/youtube/playlists/:id/items', requireAuth, async (req: AuthRequest, res) => {
    const playlistId = String(req.params['id'] ?? '');
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(playlistId)) { res.status(400).json({ error: 'Invalid playlist ID.' }); return; }
    try {
      const { listYouTubePlaylistItems } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(await listYouTubePlaylistItems(req.dbUser!.uid, playlistId));
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to load playlist items.' });
    }
  });

  app.post('/api/youtube/playlists/:id/items', requireAuth, async (req: AuthRequest, res) => {
    const playlistId = String(req.params['id'] ?? '');
    const videoId = typeof req.body?.videoId === 'string' ? req.body.videoId : '';
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(playlistId) || !/^[A-Za-z0-9_-]{6,32}$/.test(videoId) || req.body?.confirmAdd !== true) {
      res.status(400).json({ error: 'A valid playlist ID, video ID and explicit add confirmation are required.' }); return;
    }
    try {
      const { addYouTubeVideoToPlaylist } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(201).json({ item: await addYouTubeVideoToPlaylist(req.dbUser!.uid, playlistId, videoId) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to add video to playlist.' });
    }
  });

  app.patch('/api/youtube/playlists/:id/items/:itemId', requireAuth, async (req: AuthRequest, res) => {
    const playlistId = String(req.params['id'] ?? '');
    const itemId = String(req.params['itemId'] ?? '');
    const position = req.body?.position;
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(playlistId) || !/^[A-Za-z0-9_-]{6,128}$/.test(itemId) || !Number.isSafeInteger(position) || position < 0 || position > 500) {
      res.status(400).json({ error: 'Invalid playlist item position update.' }); return;
    }
    try {
      const { updateYouTubePlaylistItemPosition } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ item: await updateYouTubePlaylistItemPosition(req.dbUser!.uid, playlistId, itemId, position) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to reorder playlist item.' });
    }
  });

  app.delete('/api/youtube/playlists/:id/items/:itemId', requireAuth, async (req: AuthRequest, res) => {
    const playlistId = String(req.params['id'] ?? '');
    const itemId = String(req.params['itemId'] ?? '');
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(playlistId) || !/^[A-Za-z0-9_-]{6,128}$/.test(itemId) || req.body?.confirm !== true) {
      res.status(400).json({ error: 'A valid playlist and item ID with explicit confirmation are required.' }); return;
    }
    try {
      const { deleteYouTubePlaylistItem } = await import('./src/lib/youtube-api.ts');
      await deleteYouTubePlaylistItem(req.dbUser!.uid, playlistId, itemId);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ deleted: true });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to remove playlist item.' });
    }
  });

  app.patch('/api/youtube/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
    const playlistId = String(req.params['id'] ?? '');
    const body = req.body ?? {};
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(playlistId) ||
      (body.title !== undefined && (typeof body.title !== 'string' || body.title.length < 1 || body.title.length > 150)) ||
      (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 5000)) ||
      (body.privacyStatus !== undefined && !['private', 'unlisted', 'public'].includes(body.privacyStatus)) ||
      (body.privacyStatus !== undefined && body.privacyStatus !== 'private' && body.confirmPublish !== true)) {
      res.status(400).json({ error: 'Invalid YouTube playlist update.' }); return;
    }
    if (!['title', 'description', 'privacyStatus'].some((key) => body[key] !== undefined)) {
      res.status(400).json({ error: 'Provide at least one playlist field to update.' }); return;
    }
    try {
      const { updateYouTubePlaylist } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ playlist: await updateYouTubePlaylist(req.dbUser!.uid, playlistId, body) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to update YouTube playlist.' });
    }
  });

  app.post('/api/youtube/comments/:id/replies', requireAuth, async (req: AuthRequest, res) => {
    const parentId = String(req.params['id'] ?? '');
    const textOriginal = typeof req.body?.textOriginal === 'string' ? req.body.textOriginal.trim() : '';
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(parentId) || !textOriginal || textOriginal.length > 10000 || req.body?.confirmReply !== true) {
      res.status(400).json({ error: 'A valid parent comment, reply text, and explicit confirmation are required.' }); return;
    }
    try {
      const { replyToYouTubeComment } = await import('./src/lib/youtube-api.ts');
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(201).json({ reply: await replyToYouTubeComment(req.dbUser!.uid, parentId, textOriginal) });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to reply to YouTube comment.' });
    }
  });

  app.post('/api/youtube/comments/:id/moderation', requireAuth, async (req: AuthRequest, res) => {
    const commentId = String(req.params['id'] ?? '');
    const moderationStatus = req.body?.moderationStatus;
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(commentId) || !['heldForReview', 'published', 'rejected'].includes(moderationStatus) || req.body?.confirm !== true) {
      res.status(400).json({ error: 'Invalid comment moderation request.' }); return;
    }
    try {
      const { moderateYouTubeComment } = await import('./src/lib/youtube-api.ts');
      await moderateYouTubeComment(req.dbUser!.uid, commentId, moderationStatus);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ updated: true });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to update comment moderation.' });
    }
  });

  app.delete('/api/youtube/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
    const playlistId = String(req.params['id'] ?? '');
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(playlistId) || req.body?.confirm !== true) {
      res.status(400).json({ error: 'A valid playlist ID and explicit confirm=true are required.' }); return;
    }
    try {
      const { deleteYouTubePlaylist } = await import('./src/lib/youtube-api.ts');
      await deleteYouTubePlaylist(req.dbUser!.uid, playlistId);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ deleted: true });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to delete YouTube playlist.' });
    }
  });

  app.delete('/api/youtube/comments/:id', requireAuth, async (req: AuthRequest, res) => {
    const commentId = String(req.params['id'] ?? '');
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(commentId) || req.body?.confirm !== true) {
      res.status(400).json({ error: 'A valid comment ID and explicit confirm=true are required.' }); return;
    }
    try {
      const { deleteYouTubeComment } = await import('./src/lib/youtube-api.ts');
      await deleteYouTubeComment(req.dbUser!.uid, commentId);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ deleted: true });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to delete YouTube comment.' });
    }
  });

  // Retired providers remain as authenticated compatibility stubs so old clients
  // cannot distinguish a missing route from a protected route. They are not configured
  // or shown as active integrations.
  for (const retiredProvider of ['meta', 'x'] as const) {
    app.get(`/api/integrations/${retiredProvider}/connect`, requireAuth, (_req, res) => {
      res.status(410).json({ error: 'This integration provider is retired.' });
    });
    app.get(`/api/integrations/${retiredProvider}/callback`, (_req, res) => {
      res.redirect(303, `/?integration=error&provider=${retiredProvider}`);
    });
  }

  app.delete('/api/integrations/:provider', requireAuth, async (req: AuthRequest, res) => {
    const provider = req.params['provider'];
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!['google', 'github'].includes(provider ?? '')) {
      res.status(400).json({ error: 'Invalid integration provider.' });
      return;
    }
    try {
      const { revokeOAuthConnection } = await import('./src/lib/integration-oauth.ts');
      const disconnected = await revokeOAuthConnection(req.dbUser.uid, provider as 'google' | 'github');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ disconnected });
    } catch (error) {
      console.error('Integration disconnect failed:', error);
      res.status(500).json({ error: 'Unable to disconnect integration.' });
    }
  });

  app.post('/api/integrations/:provider/refresh', requireAuth, async (req: AuthRequest, res) => {
    const provider = req.params['provider'];
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (provider !== 'google') {
      res.status(400).json({ error: 'Invalid integration provider.' });
      return;
    }
    try {
      const { refreshOAuthConnection } = await import('./src/lib/integration-oauth.ts');
      const refreshed = await refreshOAuthConnection(req.dbUser.uid, 'google');
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ refreshed });
    } catch (error) {
      console.error('Integration token refresh failed:', error);
      res.status(409).json({ error: error instanceof Error ? error.message : 'Unable to refresh provider authorization.' });
    }
  });

  // Short-lived terminal pairing. The poll secret is never placed in the browser URL.
  app.post('/api/device-pairings', async (_req, res) => {
    try {
      const pairing = await createDevicePairing();
      res.status(201).json({ code: pairing.code, pollSecret: pairing.pollSecret, expiresAt: pairing.expiresAt });
    } catch (error) {
      console.error('Device pairing creation failed:', error);
      res.status(500).json({ error: 'Unable to start terminal pairing.' });
    }
  });

  app.post('/api/device-pairings/approve', requireAuth, async (req: AuthRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!/^NOT3-[A-F0-9]{12}$/.test(code)) {
      res.status(400).json({ error: 'Enter a valid NOT3 pairing code.' });
      return;
    }
    try {
      const approved = await approveDevicePairing(code, req.dbUser!.uid);
      if (!approved) {
        res.status(404).json({ error: 'Pairing code is invalid, expired, or already used.' });
        return;
      }
      res.json({ approved: true, message: 'Terminal pairing approved. Return to your terminal.' });
    } catch (error) {
      console.error('Device pairing approval failed:', error);
      res.status(500).json({ error: 'Unable to approve this terminal.' });
    }
  });

  app.post('/api/device-pairings/poll', async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const pollSecret = req.header('x-not3-poll-secret') ?? '';
    if (!/^NOT3-[A-F0-9]{12}$/.test(code) || pollSecret.length < 40 || pollSecret.length > 100) {
      res.status(400).json({ error: 'Invalid pairing poll request.' });
      return;
    }
    try {
      const result = await pollDevicePairing(code, pollSecret);
      if (result.status === 'expired') {
        res.status(410).json({ status: 'expired', error: 'Pairing expired. Start again in the terminal.' });
        return;
      }
      res.json(result);
    } catch (error) {
      console.error('Device pairing poll failed:', error);
      res.status(500).json({ error: 'Unable to check terminal pairing.' });
    }
  });

  app.post('/api/device/session', async (req, res) => {
    const token = req.header('x-not3-device-token') ?? '';
    if (token.length < 40 || token.length > 100) { res.status(401).json({ error: 'Device authentication required.' }); return; }
    try {
      const device = await validateConnectedDeviceToken(token);
      if (!device) { res.status(401).json({ authenticated: false, error: 'Device credential is invalid or revoked.' }); return; }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ authenticated: true, deviceId: device.id });
    } catch (error) { console.error('Device session validation failed:', error); res.status(500).json({ error: 'Unable to validate device session.' }); }
  });

  app.delete('/api/device/session', async (req, res) => {
    const token = req.header('x-not3-device-token') ?? '';
    if (token.length < 40 || token.length > 100) { res.status(401).json({ error: 'Device authentication required.' }); return; }
    try {
      const revoked = await revokeConnectedDeviceToken(token);
      if (!revoked) { res.status(401).json({ revoked: false, error: 'Device credential is invalid or already revoked.' }); return; }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ revoked: true });
    } catch (error) { console.error('Device self-revocation failed:', error); res.status(500).json({ error: 'Unable to revoke device credential.' }); }
  });

  app.get('/api/devices', requireAuth, async (req: AuthRequest, res) => {
    try { res.json({ devices: await listConnectedDevices(req.dbUser!.id) }); }
    catch (error) { console.error('Device list failed:', error); res.status(500).json({ error: 'Unable to load connected devices.' }); }
  });

  app.delete('/api/devices/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: 'Invalid device ID.' }); return; }
    try {
      const revoked = await revokeConnectedDevice(req.dbUser!.id, id);
      if (!revoked) { res.status(404).json({ error: 'Active device not found for this account.' }); return; }
      res.json({ revoked: true });
    } catch (error) { console.error('Device revocation failed:', error); res.status(500).json({ error: 'Unable to revoke device.' }); }
  });

  // Authenticated user profile & dashboard snapshot
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = req.dbUser!;
      const { getMfaStatus, verifyMfaSession } = await import('./src/lib/account-mfa.ts');
      const [mfaBase, premium, notifications, announcements, settings, adminCount] = await Promise.all([
        getMfaStatus(dbUser.uid),
        getUserPremiumState(dbUser.id),
        getNotificationsForUser(dbUser.id),
        getActiveAnnouncements(),
        getPortalSettings(),
        countAdmins(),
      ]);

      const canClaimInitialAdmin = !hasEnvAdminAllowlist() && adminCount === 0;
      const mfaCookie = (req.headers.cookie ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith('not3metq_mfa='))?.slice('not3metq_mfa='.length);
      const mfa = { ...mfaBase, sessionVerified: verifyMfaSession(dbUser.uid, mfaCookie) };

      res.json({
        mfa,
        user: {
          id: dbUser.id,
          uid: dbUser.uid,
          email: dbUser.email,
          displayName: dbUser.displayName,
          role: req.isAdmin ? 'admin' : dbUser.role,
          membershipStatus: dbUser.membershipStatus,
          premiumStatus: dbUser.premiumStatus,
          avatarUrl: dbUser.avatarUrl,
          createdAt: dbUser.createdAt,
        },
        isAdmin: Boolean(req.isAdmin),
        canClaimInitialAdmin,
        premium,
        notifications,
        announcements,
        portalSettings: settings,
      });
    } catch (error) {
      console.error('Failed to load profile snapshot:', error);
      res.status(500).json({ error: 'Unable to load account dashboard.' });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile update.' });
        return;
      }
      const updated = await updateUserDisplayName(req.dbUser!.id, parsed.data.displayName);
      res.json({
        user: {
          id: updated.id,
          uid: updated.uid,
          email: updated.email,
          displayName: updated.displayName,
          role: req.isAdmin ? 'admin' : updated.role,
          membershipStatus: updated.membershipStatus,
          premiumStatus: updated.premiumStatus,
          avatarUrl: updated.avatarUrl,
          createdAt: updated.createdAt,
        },
      });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
    try {
      await markAllNotificationsRead(req.dbUser!.id);
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to mark notifications read:', error);
      res.status(500).json({ error: 'Unable to update notifications.' });
    }
  });

  // One-time initial admin claim strictly locked once any admin exists or env allowlists are set
  app.post('/api/admin/claim-initial-owner', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (hasEnvAdminAllowlist()) {
        res.status(403).json({
          error: 'Administrator accounts are managed via environment configuration.',
        });
        return;
      }
      const result = await claimInitialAdminIfNone(req.dbUser!);
      if (!result.claimed) {
        res.status(409).json({
          error: 'An administrator account has already been configured for this portal.',
        });
        return;
      }
      res.json({ claimed: true, role: 'admin' });
    } catch (error) {
      console.error('Initial admin claim failed:', error);
      res.status(500).json({ error: 'Unable to complete administrator setup.' });
    }
  });

  // Premium status & submission routes
  app.get('/api/premium/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const premium = await getUserPremiumState(req.dbUser!.id);
      res.json(premium);
    } catch (error) {
      console.error('Failed to fetch Premium status:', error);
      res.status(500).json({ error: 'Unable to load Premium status.' });
    }
  });

  app.post(
    '/api/premium/submissions',
    requireAuth,
    (req: Request, res: Response, next: NextFunction) => {
      upload.single('proofImage')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          const msg =
            err.code === 'LIMIT_FILE_SIZE'
              ? 'Screenshot exceeds the 5 MB maximum upload size.'
              : 'File upload failed. Please select a single PNG, JPEG, or WebP image.';
          res.status(400).json({ error: msg });
          return;
        }
        if (err) {
          res.status(400).json({ error: 'Invalid upload request.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      try {
        const bodyParsed = submitProofSchema.safeParse(req.body);
        if (!bodyParsed.success) {
          res.status(400).json({
            error: 'Please confirm that you have subscribed to the official YouTube channel before uploading proof.',
          });
          return;
        }

        const file = req.file;
        if (!file || !file.buffer) {
          res.status(400).json({ error: 'Please select a screenshot image to upload.' });
          return;
        }

        let validated;
        try {
          validated = validateProofImageBuffer(file.buffer, file.originalname);
        } catch (validationErr) {
          res.status(400).json({
            error: validationErr instanceof Error ? validationErr.message : 'Invalid image file.',
          });
          return;
        }

        const submission = await createProofSubmission({
          userId: req.dbUser!.id,
          userUid: req.dbUser!.uid,
          userEmail: req.dbUser!.email,
          originalFilename: validated.safeFilename,
          mimeType: validated.mimeType,
          fileSizeBytes: validated.fileSizeBytes,
          fileSha256: validated.fileSha256,
          fileBase64: file.buffer.toString('base64'),
        });

        res.status(201).json({
          submission: {
            id: submission.id,
            status: submission.status,
            originalFilename: submission.originalFilename,
            mimeType: submission.mimeType,
            fileSizeBytes: submission.fileSizeBytes,
            hasFile: submission.hasFile,
            createdAt: submission.createdAt,
          },
          message:
            'Your proof has been submitted. Our team will review it. Premium activation is not automatic.',
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'PENDING_EXISTS') {
          res.status(409).json({
            error: 'You already have a verification submission pending review.',
          });
          return;
        }
        if (error instanceof Error && error.message === 'ALREADY_PREMIUM') {
          res.status(409).json({
            error: 'Your account already has an active Premium activation code.',
          });
          return;
        }
        console.error('Proof submission failed:', error);
        res.status(500).json({ error: 'Unable to submit proof at this time.' });
      }
    },
  );

  // Private, authorized proof file access (never public!)
  app.get('/api/proofs/:id/file', requireAuth, async (req: AuthRequest, res) => {
    const idParam = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isFinite(idParam) || idParam <= 0) {
      res.status(400).json({ error: 'Invalid submission ID.' });
      return;
    }

    try {
      const result = await getPrivateProofFileForUser({
        submissionId: idParam,
        requesterUserId: req.dbUser!.id,
        isAdmin: Boolean(req.isAdmin),
      });

      if (!result.found) {
        res.status(404).json({ error: 'Proof image not found or has been deleted.' });
        return;
      }
      if (result.forbidden) {
        res.status(403).json({ error: 'You do not have permission to access this proof file.' });
        return;
      }

      const buffer = Buffer.from(result.file.dataBase64, 'base64');
      res.setHeader('Content-Type', result.file.mimeType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');
      res.send(buffer);
    } catch (error) {
      console.error('Private proof retrieval failed:', error);
      res.status(500).json({ error: 'Unable to load proof image.' });
    }
  });

  app.delete('/api/proofs/:id/file', requireAuth, async (req: AuthRequest, res) => {
    const idParam = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isFinite(idParam) || idParam <= 0) {
      res.status(400).json({ error: 'Invalid submission ID.' });
      return;
    }

    try {
      const result = await deleteUserProofFile({
        submissionId: idParam,
        actor: req.dbUser!,
        isAdmin: Boolean(req.isAdmin),
      });

      if (!result.found) {
        res.status(404).json({ error: 'Proof submission not found.' });
        return;
      }
      if (result.forbidden) {
        res.status(403).json({ error: 'You do not have permission to delete this proof.' });
        return;
      }

      res.json({ deleted: true });
    } catch (error) {
      console.error('Proof file deletion failed:', error);
      res.status(500).json({ error: 'Unable to delete uploaded proof.' });
    }
  });

  // Administrator routes (strictly enforced server-side)
  app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
    try {
      const [overview, settings] = await Promise.all([
        getAdminOverviewData(),
        getPortalSettings(),
      ]);
      res.json({
        ...overview,
        portalSettings: settings,
        configWarnings: {
          envAllowlistConfigured: hasEnvAdminAllowlist(),
          activationSecretConfigured: isActivationSecretConfigured(),
        },
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Unable to load administrator overview.' });
    }
  });

  app.post(
    '/api/admin/submissions/:id/review',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      const submissionId = Number.parseInt(String(req.params['id']), 10);
      if (!Number.isFinite(submissionId) || submissionId <= 0) {
        res.status(400).json({ error: 'Invalid submission ID.' });
        return;
      }

      const parsed = reviewSubmissionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid review payload.' });
        return;
      }

      try {
        const result = await reviewProofSubmissionTransaction({
          submissionId,
          decision: parsed.data.decision,
          reviewNote: parsed.data.reviewNote,
          adminUser: req.dbUser!,
        });

        if (result.status === 'not_found') {
          res.status(404).json({ error: 'Submission not found.' });
          return;
        }
        if (result.status === 'duplicate_code' || result.status === 'already_approved') {
          res.status(409).json({
            error: 'This submission has already been approved and issued an activation code.',
            code: 'code' in result ? result.code : null,
          });
          return;
        }
        if (result.status === 'cannot_reject_approved') {
          res.status(409).json({
            error: 'An approved submission cannot be rejected directly. Revoke the activation code instead if policy requires.',
          });
          return;
        }

        res.json({ status: result.status, code: 'code' in result ? result.code : null });
      } catch (error) {
        console.error('Review submission failed:', error);
        res.status(500).json({ error: 'Unable to process verification review.' });
      }
    },
  );

  app.post('/api/admin/codes/:id/revoke', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const codeId = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isFinite(codeId) || codeId <= 0) {
      res.status(400).json({ error: 'Invalid activation code ID.' });
      return;
    }

    const parsed = revokeCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid revocation reason.' });
      return;
    }

    try {
      const result = await revokeActivationCodeTransaction({
        codeId,
        reason: parsed.data.reason,
        adminUser: req.dbUser!,
      });

      if (!result.found) {
        res.status(404).json({ error: 'Activation code not found.' });
        return;
      }
      if (result.alreadyRevoked) {
        res.status(409).json({ error: 'Activation code is already revoked.' });
        return;
      }

      res.json({ revoked: true });
    } catch (error) {
      console.error('Code revocation failed:', error);
      res.status(500).json({ error: 'Unable to revoke activation code.' });
    }
  });

  app.post('/api/admin/announcements', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const parsed = announcementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid announcement.' });
      return;
    }

    try {
      const created = await createAnnouncementAdmin({
        ...parsed.data,
        adminUser: req.dbUser!,
      });
      res.status(201).json({ announcement: created });
    } catch (error) {
      console.error('Create announcement failed:', error);
      res.status(500).json({ error: 'Unable to publish announcement.' });
    }
  });

  app.patch('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const id = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid announcement ID.' });
      return;
    }
    const isActive = Boolean(req.body?.isActive);
    try {
      const updated = await updateAnnouncementStatusAdmin({
        id,
        isActive,
        adminUser: req.dbUser!,
      });
      if (!updated) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }
      res.json({ announcement: updated });
    } catch (error) {
      console.error('Update announcement failed:', error);
      res.status(500).json({ error: 'Unable to update announcement.' });
    }
  });

  app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const id = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid announcement ID.' });
      return;
    }
    try {
      const deleted = await deleteAnnouncementAdmin(id, req.dbUser!);
      if (!deleted) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete announcement failed:', error);
      res.status(500).json({ error: 'Unable to delete announcement.' });
    }
  });

  app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const parsed = releaseSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings.' });
      return;
    }
    try {
      const saved = await savePortalSettings(parsed.data, req.dbUser!);
      res.json({ portalSettings: saved });
    } catch (error) {
      console.error('Save settings failed:', error);
      res.status(500).json({ error: 'Unable to save portal settings.' });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

// Vercel detects this Express entrypoint and serves the exported app as a Function.
const vercelApp = createApp();
export default vercelApp;

async function startServer() {
  const app = createApp();
  const isProd = process.env['NODE_ENV'] === 'production';
  const port = Number.parseInt(process.env['PORT'] ?? '3000', 10) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`NOT3METQ Official Portal running on http://0.0.0.0:${port}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
