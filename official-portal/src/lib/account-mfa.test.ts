import { describe, expect, it } from 'vitest';
import { generateTotpCode, verifyAuthenticatorCode, isMfaEnforcementActive, describeResendEmailFailure } from './account-mfa.ts';
import { afterEach, vi } from 'vitest';

afterEach(() => { vi.useRealTimers(); });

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


describe('NOT3METQ mandatory account authentication deadline', () => {
  it('does not lock accounts before the 20 January 2027 IST deadline', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-20T18:29:59.000Z'));
    expect(isMfaEnforcementActive()).toBe(false);
  });

  it('enforces account authentication from 20 January 2027 midnight IST', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-20T18:30:00.000Z'));
    expect(isMfaEnforcementActive()).toBe(true);
  });
});

describe('Resend email delivery diagnostics', () => {
  it('identifies an invalid API key without exposing provider secrets', () => {
    expect(describeResendEmailFailure(401)).toContain('RESEND_API_KEY');
  });

  it('identifies an unverified sender domain', () => {
    expect(describeResendEmailFailure(403, 'The domain is not verified')).toContain('Verify the sender domain');
  });

  it('handles rate limits and temporary provider outages', () => {
    expect(describeResendEmailFailure(429)).toContain('rate limit');
    expect(describeResendEmailFailure(503)).toContain('temporarily unavailable');
  });
});
