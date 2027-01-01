import { describe, expect, it } from 'vitest';
import { normalizeDeveloperApiKeyInput } from './developer-api-validation.ts';

describe('developer API key input validation', () => {
  it('trims a valid key name and deduplicates supported scopes', () => {
    expect(normalizeDeveloperApiKeyInput('  AI Studio app  ', ['google.profile.read', 'google.profile.read'])).toEqual({
      name: 'AI Studio app',
      scopes: ['google.profile.read'],
    });
  });

  it('rejects an empty or oversized key name', () => {
    expect(() => normalizeDeveloperApiKeyInput('   ', ['google.profile.read'])).toThrow('Key name must be 1–60 characters.');
    expect(() => normalizeDeveloperApiKeyInput('x'.repeat(61), ['google.profile.read'])).toThrow('Key name must be 1–60 characters.');
  });

  it('rejects empty, malformed, or unsupported permissions instead of silently dropping them', () => {
    expect(() => normalizeDeveloperApiKeyInput('App', [])).toThrow('supported API permissions');
    expect(() => normalizeDeveloperApiKeyInput('App', ['google.profile.read', 'admin.all'])).toThrow('supported API permissions');
    expect(() => normalizeDeveloperApiKeyInput('App', 'google.profile.read')).toThrow('supported API permissions');
  });
});
