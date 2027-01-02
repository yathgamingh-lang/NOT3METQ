import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const OAUTH_SCOPES = [
  'not3metq.profile.read',
  'not3metq.integrations.read',
] as const;
export type OAuthScope = typeof OAUTH_SCOPES[number];

export function createOpaqueSecret(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createPkceS256Challenge(verifier: string): string {
  return createHash('sha256').update(verifier, 'ascii').digest('base64url');
}

export function isValidPkceVerifier(verifier: string): boolean {
  return /^[A-Za-z0-9._~-]{43,128}$/.test(verifier);
}

export function isValidPkceChallenge(challenge: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(challenge);
}

export function safeEqualText(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function parseOAuthScopes(input: string): OAuthScope[] | null {
  const values = [...new Set(input.split(/\\s+/).filter(Boolean))];
  if (values.length === 0 || values.some((value) => !OAUTH_SCOPES.includes(value as OAuthScope))) {
    return null;
  }
  return values as OAuthScope[];
}
