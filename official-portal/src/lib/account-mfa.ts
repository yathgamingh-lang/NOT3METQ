import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { decryptIntegrationToken, encryptIntegrationToken } from './integration-token-crypto.ts';

const ISSUER = 'NOT3METQ';
const SECRET = () => process.env['INTEGRATION_STATE_SECRET']?.trim() || '';
const AUTHENTICATION_DEADLINE = Date.parse('2027-01-20T18:30:00.000Z'); // 20 Jan, 23:59:59 IST
const REMINDER_CUTOFF = Date.parse('2027-01-16T18:30:00.000Z'); // 16 Jan, 23:59:59 IST

function digest(value: string): string {
  const secret = SECRET();
  if (secret.length < 32) throw new Error('Account security secret is not configured.');
  return createHmac('sha256', secret).update(value).digest('hex');
}
function base32Encode(bytes: Buffer): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0; const out: number[] = [];
  for (const char of input.replace(/=+$/,'').toUpperCase()) {
    const n = alphabet.indexOf(char); if (n < 0) throw new Error('Invalid authenticator secret.');
    value = (value << 5) | n; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
export function generateTotpCode(secret: string, at = Date.now()): string {
  const counter = Math.floor(at / 30000);
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const offset = hmac[hmac.length - 1]! & 15;
  const binary = ((hmac[offset]! & 127) << 24) | ((hmac[offset + 1]! & 255) << 16) | ((hmac[offset + 2]! & 255) << 8) | (hmac[offset + 3]! & 255);
  return String(binary % 1_000_000).padStart(6, '0');
}
export function verifyAuthenticatorCode(secret: string, code: string, at = Date.now()): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const now = Date.now();
  return [-1, 0, 1].some((step) => {
    const expected = Buffer.from(generateTotpCode(secret, at + step * 30000));
    const actual = Buffer.from(code);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  });
}
async function rowFor(uid: string) {
  const result = await db.execute(sql`SELECT user_uid, email_code_hash, email_code_expires_at, email_code_attempts, email_last_sent_at, email_verified_at, pending_secret_ciphertext, totp_secret_ciphertext, enabled_at, recovery_hashes, recovery_acknowledged_at, reminder_until FROM account_mfa WHERE user_uid = ${uid} LIMIT 1`);
  return result.rows[0] as Record<string, unknown> | undefined;
}
export async function getMfaStatus(uid: string) {
  const row = await rowFor(uid);
  return {
    emailVerified: Boolean(row?.['email_verified_at']),
    authenticatorEnabled: Boolean(row?.['enabled_at']),
    recoveryAcknowledged: Boolean(row?.['recovery_acknowledged_at']),
    required: true,
    enforcementActive: Date.now() >= AUTHENTICATION_DEADLINE,
    deadline: new Date(AUTHENTICATION_DEADLINE).toISOString(),
    remindAt: row?.['reminder_until'] ? new Date(String(row['reminder_until'])).toISOString() : null,
    complete: Boolean(row?.['email_verified_at'] && row?.['enabled_at'] && row?.['recovery_acknowledged_at']),
  };
}
export function describeResendEmailFailure(status: number, providerMessage = ''): string {
  const message = providerMessage.toLowerCase();
  if (status === 401) return 'Email provider rejected the Resend API key. Update RESEND_API_KEY in Vercel Production with a valid Resend API key, then redeploy.';
  if ((status === 403 || status === 422) && /domain|sender|from address|verified|verification/.test(message)) {
    return 'Resend rejected the sender address. Verify the sender domain in Resend, then set SECURITY_EMAIL_FROM to an address on that verified domain in Vercel Production.';
  }
  if (status === 403 || status === 422) {
    return 'Resend rejected the email configuration. Check the sender address and recipient restrictions in your Resend account.';
  }
  if (status === 429) return 'Resend rate limit reached. Wait a little before requesting another verification email.';
  if (status >= 500) return 'Resend email service is temporarily unavailable. Please try again later.';
  return 'Resend rejected the verification email request. Check the Resend API key and verified sender configuration.';
}

export async function sendMfaEmailCode(uid: string, email: string) {
  const current = await rowFor(uid);
  if (current?.['enabled_at']) throw new Error('Authenticator is already enabled. Use an authenticator or recovery code to sign in.');
  const lastSent = current?.['email_last_sent_at'];
  if (lastSent && Date.now() - new Date(String(lastSent)).getTime() < 60_000) throw new Error('Please wait one minute before requesting another email code.');
  const apiKey = process.env['RESEND_API_KEY']?.trim();
  const from = process.env['SECURITY_EMAIL_FROM']?.trim();
  if (!apiKey || !from) throw new Error('Email verification delivery is not configured yet. Set RESEND_API_KEY and SECURITY_EMAIL_FROM in Vercel.');
  const code = String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, '0');
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject: 'Your NOT3METQ security verification code', text: `Your NOT3METQ verification code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.` }),
    });
  } catch {
    throw new Error('Could not reach the Resend email service. Check the deployment network and try again.');
  }
  if (!response.ok) {
    const providerError = await response.json().catch(() => null) as { message?: unknown; name?: unknown } | null;
    const providerMessage = typeof providerError?.message === 'string' ? providerError.message : '';
    console.error('[MFA email] Resend request rejected', {
      status: response.status,
      providerError: typeof providerError?.name === 'string' ? providerError.name : 'unknown',
      reason: describeResendEmailFailure(response.status, providerMessage),
    });
    throw new Error(describeResendEmailFailure(response.status, providerMessage));
  }
  await db.execute(sql`INSERT INTO account_mfa (user_uid, email_code_hash, email_code_expires_at, email_code_attempts, email_last_sent_at, updated_at) VALUES (${uid}, ${digest(uid + ':' + code)}, NOW() + INTERVAL '10 minutes', 0, NOW(), NOW()) ON CONFLICT (user_uid) DO UPDATE SET email_code_hash = EXCLUDED.email_code_hash, email_code_expires_at = EXCLUDED.email_code_expires_at, email_code_attempts = 0, email_last_sent_at = NOW(), email_verified_at = NULL, pending_secret_ciphertext = NULL, totp_secret_ciphertext = NULL, enabled_at = NULL, recovery_hashes = NULL, recovery_acknowledged_at = NULL, updated_at = NOW()`);
}
export async function verifyMfaEmailCode(uid: string, code: string) {
  if (!/^\d{6}$/.test(code)) return false;
  const result = await db.execute(sql`UPDATE account_mfa SET email_verified_at = NOW(), email_code_hash = NULL, email_code_expires_at = NULL, updated_at = NOW() WHERE user_uid = ${uid} AND email_code_hash = ${digest(uid + ':' + code)} AND email_code_expires_at > NOW() AND email_code_attempts < 5 RETURNING user_uid`);
  if (result.rows.length) return true;
  await db.execute(sql`UPDATE account_mfa SET email_code_attempts = email_code_attempts + 1, updated_at = NOW() WHERE user_uid = ${uid} AND email_code_hash IS NOT NULL`);
  return false;
}
export async function beginAuthenticatorSetup(uid: string, email: string) {
  const row = await rowFor(uid);
  if (row?.['enabled_at']) throw new Error('Authenticator is already enabled.');
  if (!row?.['email_verified_at']) throw new Error('Verify the code sent to your account email first.');
  const secret = base32Encode(randomBytes(20));
  await db.execute(sql`UPDATE account_mfa SET pending_secret_ciphertext = ${encryptIntegrationToken(secret)}, updated_at = NOW() WHERE user_uid = ${uid} AND email_verified_at IS NOT NULL`);
  return { secret, otpauthUrl: `otpauth://totp/${encodeURIComponent(ISSUER + ':' + email)}?secret=${secret}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=6&period=30` };
}
export async function confirmAuthenticatorSetup(uid: string, code: string) {
  const row = await rowFor(uid);
  if (row?.['enabled_at']) throw new Error('Authenticator is already enabled.');
  const encrypted = row?.['pending_secret_ciphertext'];
  if (typeof encrypted !== 'string') throw new Error('Start authenticator setup first.');
  const secret = decryptIntegrationToken(encrypted);
  if (!verifyAuthenticatorCode(secret, code)) return null;
  const recoveryCodes = Array.from({ length: 10 }, () => {
    const raw = randomBytes(5).toString('hex').toUpperCase();
    return raw.slice(0, 5) + '-' + raw.slice(5);
  });
  const hashes = recoveryCodes.map((item) => digest(uid + ':recovery:' + item));
  await db.execute(sql`UPDATE account_mfa SET totp_secret_ciphertext = pending_secret_ciphertext, pending_secret_ciphertext = NULL, enabled_at = NOW(), recovery_hashes = ${JSON.stringify(hashes)}, recovery_acknowledged_at = NULL, updated_at = NOW() WHERE user_uid = ${uid}`);
  return recoveryCodes;
}
export async function acknowledgeRecoveryCodes(uid: string) {
  // This is a one-time enrollment acknowledgement, not an MFA login bypass.
  // Once acknowledged, subsequent access must pass the authenticator/recovery challenge.
  const result = await db.execute(sql`UPDATE account_mfa SET recovery_acknowledged_at = NOW(), updated_at = NOW() WHERE user_uid = ${uid} AND enabled_at IS NOT NULL AND recovery_hashes IS NOT NULL AND recovery_acknowledged_at IS NULL RETURNING user_uid`);
  if (!result.rows.length) return false;
  return (await getMfaStatus(uid)).complete;
}
export async function verifyMfaLoginCode(uid: string, code: string) {
  const row = await rowFor(uid);
  if (!row || typeof row['totp_secret_ciphertext'] !== 'string' || !row['enabled_at']) return false;
  return verifyAuthenticatorCode(decryptIntegrationToken(row['totp_secret_ciphertext']), code);
}
export async function verifyMfaRecoveryCode(uid: string, code: string) {
  const row = await rowFor(uid);
  if (!row || typeof row['recovery_hashes'] !== 'string') return false;
  const hash = digest(uid + ':recovery:' + code.trim().toUpperCase());
  const consumed = await db.execute(sql`UPDATE account_mfa SET recovery_hashes = (SELECT COALESCE(json_agg(code_hash)::text, '[]') FROM json_array_elements_text(recovery_hashes::jsonb) AS codes(code_hash) WHERE code_hash <> ${hash}), updated_at = NOW() WHERE user_uid = ${uid} AND recovery_hashes::jsonb @> ${JSON.stringify([hash])}::jsonb RETURNING user_uid`);
  return consumed.rows.length > 0;
}
export async function isMfaComplete(uid: string) {
  return (await getMfaStatus(uid)).complete;
}

export async function regenerateRecoveryCodes(uid: string, code: string) {
  const row = await rowFor(uid);
  if (!row || typeof row['totp_secret_ciphertext'] !== 'string' || !row['enabled_at']) return null;
  if (!verifyAuthenticatorCode(decryptIntegrationToken(row['totp_secret_ciphertext']), code)) return null;
  const recoveryCodes = Array.from({ length: 10 }, () => {
    const raw = randomBytes(5).toString('hex').toUpperCase();
    return raw.slice(0, 5) + '-' + raw.slice(5);
  });
  const hashes = recoveryCodes.map((item) => digest(uid + ':recovery:' + item));
  await db.execute(sql`UPDATE account_mfa SET recovery_hashes = ${JSON.stringify(hashes)}, recovery_acknowledged_at = NULL, updated_at = NOW() WHERE user_uid = ${uid}`);
  return recoveryCodes;
}

export function createMfaSession(uid: string): string {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(uid + ':' + expiresAt).toString('base64url');
  return payload + '.' + createHmac('sha256', SECRET()).update(payload).digest('base64url');
}
export function verifyMfaSession(uid: string, token: string | undefined): boolean {
  if (!token || token.length > 512) return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  const expected = createHmac('sha256', SECRET()).update(payload).digest();
  let actual: Buffer;
  try { actual = Buffer.from(signature, 'base64url'); } catch { return false; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  try {
    const decoded = Buffer.from(payload, 'base64url').toString('utf8');
    const split = decoded.lastIndexOf(':');
    return decoded.slice(0, split) === uid && Number(decoded.slice(split + 1)) > Date.now();
  } catch { return false; }
}

export async function deferMfaReminder(uid: string): Promise<string> {
  if (Date.now() > REMINDER_CUTOFF) throw new Error('The reminder option is no longer available. Authenticate your account to continue.');
  const currentStatus = await getMfaStatus(uid);
  if (currentStatus.complete) throw new Error('Your account is already authenticated.');
  if (currentStatus.remindAt && Date.parse(currentStatus.remindAt) > Date.now()) throw new Error('A reminder is already scheduled.');
  const remindAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.execute(sql`INSERT INTO account_mfa (user_uid, reminder_until, updated_at) VALUES (${uid}, ${remindAt}, NOW()) ON CONFLICT (user_uid) DO UPDATE SET reminder_until = EXCLUDED.reminder_until, updated_at = NOW() WHERE account_mfa.enabled_at IS NULL`);
  return remindAt.toISOString();
}

export function isMfaEnforcementActive(): boolean {
  return Date.now() >= AUTHENTICATION_DEADLINE;
}
