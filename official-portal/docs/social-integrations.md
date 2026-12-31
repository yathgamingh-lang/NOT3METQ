# NOT3METQ Social Integrations

This document defines the provider configuration contract. OAuth credentials must be stored only as Vercel/Render server-side environment variables. Never put provider secrets in Vite-prefixed variables, browser code, Git, issue comments, or chat.

## Providers and callback URLs

Use the production portal origin `https://not3metq-official-portal.vercel.app`.

| Provider | OAuth callback URL | Required provider credentials |
| --- | --- | --- |
| Meta (Facebook + Instagram) | `https://not3metq-official-portal.vercel.app/api/integrations/meta/callback` | Meta App ID and App Secret |
| X | `https://not3metq-official-portal.vercel.app/api/integrations/x/callback` | X OAuth 2.0 Client ID and Client Secret (if confidential client) |
| Google / YouTube | `https://not3metq-official-portal.vercel.app/api/integrations/google/callback` | Google OAuth Client ID and Client Secret |

Register the exact callback URL in each provider console. Local development callbacks should use a separate OAuth app or separately registered redirect URI.

## Server environment variable names

Add these only in the hosting provider's server-side Environment Variables panel:

```dotenv
INTEGRATION_STATE_SECRET=
INTEGRATION_TOKEN_ENCRYPTION_KEY=

META_CLIENT_ID=
META_CLIENT_SECRET=
META_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/meta/callback

X_CLIENT_ID=
X_CLIENT_SECRET=
X_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/x/callback

GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
GOOGLE_OAUTH_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/google/callback
```

Generate independent high-entropy secrets for state signing and token encryption. The token encryption key must be 32 bytes, base64 encoded. Do not reuse Firebase credentials or Gemini API keys.

For a PowerShell-generated key, use:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

For the state secret, generate a separate random value with at least 32 bytes of entropy:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

Paste the two generated values directly into the hosting provider's environment-variable fields. Do not commit them to this repository. The status endpoint checks only whether each value has an acceptable format; it never returns the values.


## Requested permissions

- Meta: request only the minimum permissions needed for the approved use case. Instagram account type, Meta app mode, business/page association, and app review can limit availability.
- X: request least-privilege OAuth 2.0 scopes; write/post scopes require explicit user consent and applicable X API access.
- Google/YouTube: begin with read-only YouTube scope. Request write scopes separately only if a clearly defined feature requires them.

## Database migration

Before enabling OAuth routes, apply `src/db/migrations/0002_social_integrations.sql` to the portal PostgreSQL database. The migration creates per-user provider connection storage and one-time OAuth state storage. Do not mark a provider active until the callback has been validated and tokens have been encrypted with the configured 32-byte key.

## Security and rollout checklist

- Use authorization-code OAuth with state validation; use PKCE where required.
- Keep access/refresh tokens server-side and encrypt them at rest.
- Never return tokens to the browser or log token values.
- Support disconnect/revocation and token refresh.
- Require explicit user confirmation before publishing, posting, or changing account content.
- Display a provider as connected only after the callback succeeds and a server-side connection record is stored.
- Complete provider app verification/review and test with accounts authorised by the provider.

## Current status

The server-side OAuth routes, state validation, encrypted token persistence, connection status UI, refresh/revoke controls, and unauthenticated-route tests are implemented in source. They are **not yet production-verified**: production secrets, migration 0002, provider app approvals, and real account authorization must be completed first. The UI marks an account connected only after a successful callback stores its encrypted token record.


## Implemented OAuth flow and current limitations

The portal now has authenticated connect routes:

- `GET /api/integrations/meta/connect`
- `GET /api/integrations/x/connect`
- `GET /api/integrations/google/connect`

The matching callback routes are the redirect URIs listed above. OAuth state is random, hashed before storage, expires after ten minutes, and is consumed once. X and Google use PKCE. Access and refresh tokens are encrypted server-side with AES-256-GCM before storage. The authenticated status endpoint returns provider labels and connection metadata only; it never returns token ciphertext or plaintext.

Before enabling this in production, apply `src/db/migrations/0002_social_integrations.sql` to the production database. Do not use Drizzle push against production without reviewing the proposed SQL and taking a backup.

Important limitations:
- Meta app review and business/page eligibility may be required for Instagram-related scopes. The current flow obtains a Meta user authorization; it does not yet enumerate or publish to Instagram accounts.
- X and Google access tokens can be refreshed using the encrypted refresh grant; the account panel exposes a manual refresh action. Meta long-lived tokens require provider-specific reauthorization and are not automatically refreshed. The portal's Disconnect control asks the provider to revoke the stored refresh grant where available (otherwise the access token) before deleting its local encrypted record; if the provider does not confirm revocation, the local record is retained.
- No posting, publishing, messaging, or account-management actions are enabled. OAuth authorization alone does not grant every provider permission.
- ChatGPT consumer-account login is not part of this OAuth flow. An OpenAI API integration is separate and uses its own API credentials.


### Apply the production database migration

The portal includes a transactional migration runner. From `official-portal/`, with the production database URL supplied only through your shell environment:

```powershell
$env:DATABASE_URL = "YOUR_DATABASE_URL"
npm run db:migrate:social
Remove-Item Env:DATABASE_URL
```

The runner applies only `src/db/migrations/0002_social_integrations.sql` in a transaction and rolls back on failure. Do not paste the database URL into chat, source files, or commits. After the command succeeds, verify the portal's readiness endpoint and then test OAuth with an approved provider app.
