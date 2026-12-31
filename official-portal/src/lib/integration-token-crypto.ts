import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSION = 'v1';
const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey(value = process.env['INTEGRATION_TOKEN_ENCRYPTION_KEY']): Buffer {
  if (!value) throw new Error('Integration token encryption is not configured.');
  const encoded = value.trim();
  const key = Buffer.from(encoded, 'base64');
  const canonical = key.toString('base64').replace(/=+$/, '');
  if (key.length !== 32 || canonical !== encoded.replace(/=+$/, '')) {
    throw new Error('Integration token encryption key must be base64 for exactly 32 random bytes.');
  }
  return key;
}

export function encryptIntegrationToken(plaintext: string, keyValue?: string): string {
  if (!plaintext) throw new Error('Cannot encrypt an empty integration token.');
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(keyValue), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), ciphertext.toString('base64url')].join('.');
}

export function decryptIntegrationToken(envelope: string, keyValue?: string): string {
  const [version, ivText, tagText, ciphertextText, extra] = envelope.split('.');
  if (version !== VERSION || !ivText || !tagText || ciphertextText === undefined || extra !== undefined) {
    throw new Error('Invalid encrypted integration token format.');
  }
  const iv = Buffer.from(ivText, 'base64url');
  const tag = Buffer.from(tagText, 'base64url');
  const ciphertext = Buffer.from(ciphertextText, 'base64url');
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new Error('Invalid encrypted integration token payload.');
  }
  try {
    const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(keyValue), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new Error('Unable to decrypt integration token. Check the encryption key and stored value.');
  }
}
