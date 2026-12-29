import crypto from 'node:crypto';

export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ValidatedProofImage {
  mimeType: AllowedImageMime;
  fileSizeBytes: number;
  fileSha256: string;
  safeFilename: string;
}

export function detectImageMimeFromMagicBytes(buffer: Buffer): AllowedImageMime | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function sanitizeProofFilename(rawName: string | undefined, mimeType: AllowedImageMime): string {
  const ext =
    mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
  const base = (rawName ?? 'subscription-proof')
    .replaceAll('\\', '/')
    .split('/')
    .pop() ?? 'subscription-proof';
  const stripped = base
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const safeBase = stripped || 'subscription-proof';
  return `${safeBase}.${ext}`;
}

export function validateProofImageBuffer(
  buffer: Buffer,
  originalName: string | undefined,
): ValidatedProofImage {
  if (!buffer || buffer.length === 0) {
    throw new Error('Please upload a valid screenshot image.');
  }
  if (buffer.length > MAX_PROOF_FILE_BYTES) {
    throw new Error('Screenshot file exceeds the 5 MB maximum limit.');
  }
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime) {
    throw new Error('Only genuine PNG, JPEG, or WebP image files are accepted.');
  }
  const fileSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const safeFilename = sanitizeProofFilename(originalName, detectedMime);

  return {
    mimeType: detectedMime,
    fileSizeBytes: buffer.length,
    fileSha256,
    safeFilename,
  };
}
