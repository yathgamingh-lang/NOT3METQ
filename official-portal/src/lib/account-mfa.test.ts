import { describe, expect, it } from 'vitest';
import { generateTotpCode, verifyAuthenticatorCode } from './account-mfa.ts';

describe('NOT3METQ TOTP authenticator', () => {
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('generates RFC 6238-compatible six-digit time-based codes', () => {
    expect(generateTotpCode(rfcSecret, 59_000)).toBe('287082');
    expect(generateTotpCode(rfcSecret, 1_111_111_109_000)).toBe('081804');
    expect(generateTotpCode(rfcSecret, 1_234_567_890_000)).toBe('005924');
  });

  it('accepts the current code and rejects malformed or incorrect codes', () => {
    const now = 1_700_000_000_000;
    const code = generateTotpCode(rfcSecret, now);
    expect(verifyAuthenticatorCode(rfcSecret, code, now)).toBe(true);
    expect(verifyAuthenticatorCode(rfcSecret, 'not-a-code', now)).toBe(false);
    expect(verifyAuthenticatorCode(rfcSecret, '000000', now)).toBe(false);
  });
});
