import crypto from 'node:crypto';

const ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');

export function getActivationCodeSecret(): string {
  const configured = process.env['ACTIVATION_CODE_SECRET']?.trim();
  return configured && configured.length >= 16 ? configured : ephemeralFallbackSecret;
}

export function isActivationSecretConfigured(): boolean {
  const configured = process.env['ACTIVATION_CODE_SECRET']?.trim();
  return Boolean(configured && configured.length >= 16);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function bytesToCodeSegment(bytes: Buffer, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const byte = bytes[i % bytes.length] ?? 0;
    out += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return out;
}

export interface GeneratedActivationCode {
  codeValue: string;
  codeMasked: string;
  codeHash: string;
}

export function generateActivationCode(submissionId: number, userUid: string): GeneratedActivationCode {
  const secret = getActivationCodeSecret();
  const nonce = crypto.randomBytes(18);
  const digest = crypto
    .createHmac('sha256', secret)
    .update(`${submissionId}:${userUid}:${nonce.toString('hex')}:${Date.now()}`)
    .digest();

  const seg1 = bytesToCodeSegment(digest.subarray(0, 4), 4);
  const seg2 = bytesToCodeSegment(digest.subarray(4, 8), 4);
  const seg3 = bytesToCodeSegment(digest.subarray(8, 12), 4);
  const codeValue = `N3MQ-${seg1}-${seg2}-${seg3}`;
  const codeMasked = `N3MQ-••••-••••-${seg3}`;
  const codeHash = hashActivationCode(codeValue);

  return { codeValue, codeMasked, codeHash };
}

export function hashActivationCode(codeValue: string): string {
  return crypto
    .createHash('sha256')
    .update(codeValue.trim().toUpperCase())
    .digest('hex');
}
