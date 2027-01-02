import { describe, expect, it } from 'vitest';
import {
  createOpaqueSecret,
  createPkceS256Challenge,
  isValidPkceChallenge,
  isValidPkceVerifier,
  parseOAuthScopes,
  safeEqualText,
  sha256Hex,
} from './oauth-security.ts';

describe('OAuth security primitives', () => {
  it('creates high-entropy URL-safe opaque secrets', () => {
    const secret = createOpaqueSecret();
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(createOpaqueSecret()).not.toBe(secret);
  });

  it('validates PKCE S256 verifier and challenge formats', () => {
    const verifier = 'a'.repeat(43);
    const challenge = createPkceS256Challenge(verifier);
    expect(isValidPkceVerifier(verifier)).toBe(true);
    expect(isValidPkceChallenge(challenge)).toBe(true);
    expect(isValidPkceVerifier('short')).toBe(false);
    expect(isValidPkceChallenge('plain')).toBe(false);
  });

  it('hashes secrets and compares equal-length strings safely', () => {
    expect(sha256Hex('secret')).toHaveLength(64);
    expect(safeEqualText('same', 'same')).toBe(true);
    expect(safeEqualText('same', 'else')).toBe(false);
    expect(safeEqualText('a', 'longer')).toBe(false);
  });

  it('accepts only explicit read-only connector scopes', () => {
    expect(parseOAuthScopes('not3metq.profile.read not3metq.integrations.read')).toEqual([
      'not3metq.profile.read',
      'not3metq.integrations.read',
    ]);
    expect(parseOAuthScopes('not3metq.profile.read admin.all')).toBeNull();
    expect(parseOAuthScopes('')).toBeNull();
  });
});
