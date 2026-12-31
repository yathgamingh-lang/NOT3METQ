export type IntegrationProvider = 'meta' | 'x' | 'google';

const PROVIDER_ENV: Record<IntegrationProvider, string[]> = {
  meta: ['META_CLIENT_ID', 'META_CLIENT_SECRET', 'META_REDIRECT_URI'],
  x: ['X_CLIENT_ID', 'X_CLIENT_SECRET', 'X_REDIRECT_URI'],
  google: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI'],
};

export function getIntegrationConfiguration() {
  const sharedReady = Boolean(
    process.env['INTEGRATION_STATE_SECRET']?.trim() &&
    process.env['INTEGRATION_TOKEN_ENCRYPTION_KEY']?.trim(),
  );
  return {
    sharedSecurityReady: sharedReady,
    providers: Object.entries(PROVIDER_ENV).map(([provider, keys]) => {
      const missing = keys.filter((key) => !process.env[key]?.trim());
      return {
        provider,
        configured: missing.length === 0 && sharedReady,
        missing: [...missing, ...(!sharedReady ? ['INTEGRATION_STATE_SECRET', 'INTEGRATION_TOKEN_ENCRYPTION_KEY'] : [])],
        status: missing.length === 0 && sharedReady ? 'configuration_present' : 'configuration_required',
      };
    }),
    note: 'Configuration presence is not proof of OAuth connectivity. Provider authorization and callback verification are required before a connection can be marked active.',
  };
}
