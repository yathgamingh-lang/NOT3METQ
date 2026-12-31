export type IntegrationProvider = 'meta' | 'x' | 'google' | 'github';

const PROVIDER_ENV: Record<IntegrationProvider, string[]> = {
  meta: ['META_CLIENT_ID', 'META_CLIENT_SECRET', 'META_REDIRECT_URI'],
  x: ['X_CLIENT_ID', 'X_CLIENT_SECRET', 'X_REDIRECT_URI'],
  google: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI'],
  github: ['GITHUB_OAUTH_CLIENT_ID', 'GITHUB_OAUTH_CLIENT_SECRET', 'GITHUB_OAUTH_REDIRECT_URI'],
};

function isValidEncryptionKey(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const decoded = Buffer.from(value.trim(), 'base64');
    return decoded.length === 32 && decoded.toString('base64').replace(/=+$/, '') === value.trim().replace(/=+$/, '');
  } catch {
    return false;
  }
}

function isValidStateSecret(value: string | undefined): boolean {
  return Boolean(value && Buffer.byteLength(value.trim(), 'utf8') >= 32);
}

export function getIntegrationConfiguration() {
  const stateSecretValid = isValidStateSecret(process.env['INTEGRATION_STATE_SECRET']);
  const encryptionKeyValid = isValidEncryptionKey(process.env['INTEGRATION_TOKEN_ENCRYPTION_KEY']);
  const sharedMissing = [
    ...(!stateSecretValid ? ['INTEGRATION_STATE_SECRET'] : []),
    ...(!encryptionKeyValid ? ['INTEGRATION_TOKEN_ENCRYPTION_KEY (must be base64 for exactly 32 random bytes)'] : []),
  ];

  return {
    sharedSecurityReady: sharedMissing.length === 0,
    providers: Object.entries(PROVIDER_ENV).map(([provider, keys]) => {
      const missing = keys.filter((key) => !process.env[key]?.trim());
      const issues = [...missing, ...sharedMissing];
      return {
        provider,
        configured: issues.length === 0,
        missing: issues,
        status: issues.length === 0 ? 'configuration_present' : 'configuration_required',
      };
    }),
    note: 'Configuration presence is not proof of OAuth connectivity. Provider authorization and callback verification are required before a connection can be marked active.',
  };
}
