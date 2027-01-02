import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateActivationCode, hashActivationCode } from '../src/lib/activation-code.ts';
import {
  detectImageMimeFromMagicBytes,
  sanitizeProofFilename,
  validateProofImageBuffer,
  MAX_PROOF_FILE_BYTES,
} from '../src/lib/file-validation.ts';
import { isAllowlistedAdmin } from '../src/lib/admin-auth.ts';
import { isSafeExternalUrl } from '../src/lib/validation.ts';
import { getIntegrationConfiguration } from '../src/lib/integration-config.ts';
import { decryptIntegrationToken, encryptIntegrationToken } from '../src/lib/integration-token-crypto.ts';
import { createApp } from '../server.ts';

describe('Activation code security helpers', () => {
  it('generates unique formatted activation codes with deterministic SHA-256 hashes', () => {
    const first = generateActivationCode(101, 'uid-user-a');
    const second = generateActivationCode(101, 'uid-user-a');

    expect(first.codeValue).toMatch(/^N3MQ-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(second.codeValue).toMatch(/^N3MQ-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(first.codeValue).not.toBe(second.codeValue);
    expect(first.codeMasked.startsWith('N3MQ-••••-••••-')).toBe(true);
    expect(first.codeHash).toBe(hashActivationCode(first.codeValue));
  });
});

describe('Proof upload magic-byte validation', () => {
  it('accepts genuine PNG magic bytes and sanitizes filenames', () => {
    const pngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    expect(detectImageMimeFromMagicBytes(pngBuffer)).toBe('image/png');
    const result = validateProofImageBuffer(pngBuffer, '../../evil/../my proof!.exe');
    expect(result.mimeType).toBe('image/png');
    expect(result.safeFilename).toBe('my-proof.png');
    expect(result.fileSha256).toHaveLength(64);
  });

  it('rejects non-image payloads even if filename ends with .png', () => {
    const fakePng = Buffer.from('<script>alert(1)</script>not a png image');
    expect(() => validateProofImageBuffer(fakePng, 'fake.png')).toThrow(
      /PNG, JPEG, or WebP/i,
    );
  });

  it('rejects oversized uploads above 5 MB', () => {
    const oversized = Buffer.alloc(MAX_PROOF_FILE_BYTES + 1, 0);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    expect(() => validateProofImageBuffer(oversized, 'huge.jpg')).toThrow(/5 MB/i);
  });

  it('strips directory traversal segments from filenames', () => {
    expect(sanitizeProofFilename('..\\..\\secret/sub.png', 'image/png')).toBe('sub.png');
  });
});

describe('URL and admin allowlist guards', () => {
  it('blocks javascript: and data: URLs', () => {
    expect(isSafeExternalUrl('https://github.com/yathgamingh-lang/NOT3METQ')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('data:text/html,<script>1</script>')).toBe(false);
  });

  it('checks UID and verified email allowlists accurately', () => {
    const prevUid = process.env['ADMIN_UID_ALLOWLIST'];
    const prevEmail = process.env['ADMIN_EMAIL_ALLOWLIST'];
    process.env['ADMIN_UID_ALLOWLIST'] = 'admin-uid-1';
    process.env['ADMIN_EMAIL_ALLOWLIST'] = 'owner@example.com';

    try {
      expect(isAllowlistedAdmin({ uid: 'admin-uid-1', email: 'other@example.com' })).toBe(true);
      expect(
        isAllowlistedAdmin({ uid: 'other', email: 'owner@example.com', email_verified: true }),
      ).toBe(true);
      expect(
        isAllowlistedAdmin({ uid: 'other', email: 'owner@example.com', email_verified: false }),
      ).toBe(false);
      expect(
        isAllowlistedAdmin({ uid: 'member-1', email: 'member@example.com', email_verified: true }),
      ).toBe(false);
    } finally {
      if (prevUid === undefined) delete process.env['ADMIN_UID_ALLOWLIST'];
      else process.env['ADMIN_UID_ALLOWLIST'] = prevUid;
      if (prevEmail === undefined) delete process.env['ADMIN_EMAIL_ALLOWLIST'];
      else process.env['ADMIN_EMAIL_ALLOWLIST'] = prevEmail;
    }
  });
});



describe('Integration token encryption', () => {
  it('round-trips tokens using authenticated AES-256-GCM encryption', () => {
    const key = Buffer.alloc(32, 7).toString('base64');
    const encrypted = encryptIntegrationToken('provider-access-token', key);
    expect(encrypted).not.toContain('provider-access-token');
    expect(encrypted.split('.')).toHaveLength(4);
    expect(decryptIntegrationToken(encrypted, key)).toBe('provider-access-token');
  });

  it('rejects tampered ciphertext and invalid encryption keys', () => {
    const key = Buffer.alloc(32, 9).toString('base64');
    const encrypted = encryptIntegrationToken('refresh-token', key);
    const parts = encrypted.split('.');
    parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => decryptIntegrationToken(parts.join('.'), key)).toThrow(/Unable to decrypt/);
    expect(() => encryptIntegrationToken('token', 'bad-key')).toThrow(/32 random bytes/);
  });
});

describe('OAuth integration configuration validation', () => {
  it('rejects missing and malformed shared secrets without exposing their values', () => {
    const names = [
      'INTEGRATION_STATE_SECRET',
      'INTEGRATION_TOKEN_ENCRYPTION_KEY',
      'META_CLIENT_ID', 'META_CLIENT_SECRET', 'META_REDIRECT_URI',
      'X_CLIENT_ID', 'X_CLIENT_SECRET', 'X_REDIRECT_URI',
      'GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI',
      'GITHUB_OAUTH_CLIENT_ID', 'GITHUB_OAUTH_CLIENT_SECRET', 'GITHUB_OAUTH_REDIRECT_URI',
    ];
    const previous = new Map(names.map((name) => [name, process.env[name]]));
    try {
      for (const name of names) delete process.env[name];
      process.env['INTEGRATION_STATE_SECRET'] = 'short';
      process.env['INTEGRATION_TOKEN_ENCRYPTION_KEY'] = 'not-a-valid-key';
      const result = getIntegrationConfiguration();
      expect(result.sharedSecurityReady).toBe(false);
      expect(result.providers.every((provider) => provider.configured === false)).toBe(true);
      expect(JSON.stringify(result)).not.toContain('not-a-valid-key');
      expect(result.providers[0]?.missing).toContain('INTEGRATION_STATE_SECRET');
      expect(result.providers[0]?.missing).toContain('INTEGRATION_TOKEN_ENCRYPTION_KEY (must be base64 for exactly 32 random bytes)');
    } finally {
      for (const [name, value] of previous) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  it('accepts correctly sized independent shared secrets when provider values exist', () => {
    const names = [
      'INTEGRATION_STATE_SECRET', 'INTEGRATION_TOKEN_ENCRYPTION_KEY',
      'META_CLIENT_ID', 'META_CLIENT_SECRET', 'META_REDIRECT_URI',
      'X_CLIENT_ID', 'X_CLIENT_SECRET', 'X_REDIRECT_URI',
      'GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI',
      'GITHUB_OAUTH_CLIENT_ID', 'GITHUB_OAUTH_CLIENT_SECRET', 'GITHUB_OAUTH_REDIRECT_URI',
    ];
    const previous = new Map(names.map((name) => [name, process.env[name]]));
    try {
      process.env['INTEGRATION_STATE_SECRET'] = Buffer.alloc(32, 1).toString('base64');
      process.env['INTEGRATION_TOKEN_ENCRYPTION_KEY'] = Buffer.alloc(32, 2).toString('base64');
      for (const name of names.slice(2)) process.env[name] = 'test-value';
      const result = getIntegrationConfiguration();
      expect(result.sharedSecurityReady).toBe(true);
      expect(result.providers.every((provider) => provider.configured === true)).toBe(true);
      expect(result.providers.every((provider) => provider.status === 'configuration_present')).toBe(true);
    } finally {
      for (const [name, value] of previous) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
});

describe('Authentication-protected Express API routes', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('returns healthy status from /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe('ok');
  });

  it('serves the database readiness probe through the health route', async () => {
    const res = await fetch(`${baseUrl}/api/health?readiness=1`);
    expect([200, 503]).toContain(res.status);
    const body = (await res.json()) as { status: string; database?: string };
    expect(['ready', 'not_ready']).toContain(body.status);
    if (res.status === 503) expect(body.database).toBe('unavailable');
  });

  it('keeps MFA and Developer API actions behind Firebase authentication', async () => {
    const protectedRequests: Array<[string, RequestInit]> = [
      ['/api/security/mfa/email-code', { method: 'POST' }],
      ['/api/security/mfa/remind', { method: 'POST' }],
      ['/api/security/mfa/verify-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: '000000' }) }],
      ['/api/security/mfa/authenticator/start', { method: 'POST' }],
      ['/api/security/mfa/authenticator/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: '000000' }) }],
      ['/api/security/mfa/login/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: '000000' }) }],
      ['/api/developer/keys', { method: 'GET' }],
      ['/api/developer/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'test', scopes: [] }) }],
    ];
    for (const [path, init] of protectedRequests) {
      const res = await fetch(`${baseUrl}${path}`, init);
      expect(res.status, path).toBe(401);
    }
  });

  it('requires a bearer API key on public developer gateway endpoints', async () => {
    for (const path of ['/v1/me', '/v1/github/profile', '/v1/youtube/channel']) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status, path).toBe(401);
    }
  });

  it('blocks unauthenticated access to account and integration status', async () => {
    const res = await fetch(`${baseUrl}/api/me`);
    expect(res.status).toBe(401);
    const integrationRes = await fetch(`${baseUrl}/api/integrations/status`);
    expect(integrationRes.status).toBe(401);
    for (const provider of ['meta', 'x', 'google']) {
      const connectRes = await fetch(`${baseUrl}/api/integrations/${provider}/connect`, { redirect: 'manual' });
      expect(connectRes.status).toBe(401);
      const disconnectRes = await fetch(`${baseUrl}/api/integrations/${provider}`, { method: 'DELETE' });
      expect(disconnectRes.status).toBe(401);
      const refreshRes = await fetch(`${baseUrl}/api/integrations/${provider}/refresh`, { method: 'POST' });
      expect(refreshRes.status).toBe(401);
      const callbackRes = await fetch(`${baseUrl}/api/integrations/${provider}/callback`, { redirect: 'manual' });
      expect(callbackRes.status).toBe(303);
      expect(callbackRes.headers.get('location')).toContain('integration=error');
    }
  });

  it('blocks unauthenticated access to /api/premium/status and proof submission', async () => {
    const statusRes = await fetch(`${baseUrl}/api/premium/status`);
    expect(statusRes.status).toBe(401);

    const submitRes = await fetch(`${baseUrl}/api/premium/submissions`, {
      method: 'POST',
    });
    expect(submitRes.status).toBe(401);
  });

  it('blocks unauthenticated access to private proof file endpoint', async () => {
    const res = await fetch(`${baseUrl}/api/proofs/1/file`);
    expect(res.status).toBe(401);
  });

  it('blocks unauthenticated access to admin overview and approval endpoints', async () => {
    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`);
    expect(overviewRes.status).toBe(401);

    const approveRes = await fetch(`${baseUrl}/api/admin/submissions/1/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve' }),
    });
    expect(approveRes.status).toBe(401);

    const revokeRes = await fetch(`${baseUrl}/api/admin/codes/1/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Policy recheck failed.' }),
    });
    expect(revokeRes.status).toBe(401);
  });

  it('protects connected-device listing and revocation behind account authentication', async () => {
    const listRes = await fetch(`${baseUrl}/api/devices`);
    expect(listRes.status).toBe(401);
    const revokeRes = await fetch(`${baseUrl}/api/devices/1`, { method: 'DELETE' });
    expect(revokeRes.status).toBe(401);
  });

  it('rejects missing or malformed terminal device credentials', async () => {
    const statusRes = await fetch(`${baseUrl}/api/device/session`, { method: 'POST' });
    expect(statusRes.status).toBe(401);
    const revokeRes = await fetch(`${baseUrl}/api/device/session`, { method: 'DELETE' });
    expect(revokeRes.status).toBe(401);
    const malformedRes = await fetch(`${baseUrl}/api/device/session`, { method: 'POST', headers: { 'x-not3-device-token': 'too-short' } });
    expect(malformedRes.status).toBe(401);
  });

  it('rejects malformed bearer tokens on protected endpoints', async () => {
    const res = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: 'Bearer not-a-real-firebase-token' },
    });
    expect(res.status).toBe(401);
  });
});
