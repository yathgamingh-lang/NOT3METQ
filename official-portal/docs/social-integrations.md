# NOT3METQ Social Integrations

This document defines the provider configuration contract. OAuth credentials must be stored only as server-side environment variables in Vercel or Render. Never put provider secrets in Vite-prefixed variables, browser code, Git, issue comments, or chat.

## Providers and callback URLs

Primary production portal: https://not3metq-official-portal.vercel.app

GitHub OAuth is configured only on Vercel for this rollout. Create a GitHub OAuth App and use the exact Homepage URL `https://not3metq-official-portal.vercel.app` and Authorization callback URL `https://not3metq-official-portal.vercel.app/api/integrations/github/callback`.

| Provider | Vercel production callback | Render fallback callback | Required provider credentials |
| --- | --- | --- | --- |
| Meta (Facebook + Instagram) | https://not3metq-official-portal.vercel.app/api/integrations/meta/callback | https://not3metq-official-portal.onrender.com/api/integrations/meta/callback | Meta App ID and App Secret |
| X | https://not3metq-official-portal.vercel.app/api/integrations/x/callback | https://not3metq-official-portal.onrender.com/api/integrations/x/callback | X OAuth 2.0 Client ID and Client Secret (if confidential client) |
| Google / YouTube | https://not3metq-official-portal.vercel.app/api/integrations/google/callback | https://not3metq-official-portal.onrender.com/api/integrations/google/callback | Google OAuth Client ID and Client Secret |
| GitHub | https://not3metq-official-portal.vercel.app/api/integrations/github/callback | Not used (Vercel only) | GitHub OAuth App Client ID and Client Secret |

Register the exact callback URL for the host you intend to use in each provider's app configuration. If both hosts should support OAuth, register both callback URLs. Local development callbacks should use a separate OAuth app or separately registered redirect URI.

## Server environment variable names

Add provider credentials only in the hosting provider's server-side Environment Variables panel.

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

    GITHUB_OAUTH_CLIENT_ID=
    GITHUB_OAUTH_CLIENT_SECRET=
    GITHUB_OAUTH_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/github/callback

For Render, set the same provider credential names but use the Render callback URI values from the table above. The Vercel and Render shared encryption/state secrets have been generated and stored independently in their respective hosting environments. Do not copy those secret values into Git, issue comments, or chat.

For a fresh environment, generate independent high-entropy values for state signing and token encryption. The token encryption key must be 32 bytes, base64 encoded. Do not reuse Firebase credentials or Gemini API keys.

PowerShell command to generate one random 32-byte base64 value:

    [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))

Run it twice to generate independent values. Paste each value directly into the hosting provider's secret environment-variable field. The status endpoint checks only whether each value has an acceptable format; it never returns the values.

## Where to add provider credentials

- Vercel: open the NOT3METQ Vercel project → Settings → Environment Variables. Add relevant provider keys to Production (and Preview/Development only if those environments will be used).
- Render fallback: open the NOT3METQ Render service → Environment. Add the same provider keys, with the Render callback URI values.

Only the provider-owned app ID/client ID and app secret/client secret are still missing. Do not send them in chat; enter them directly into the hosting dashboard.

## Requested permissions

- Meta: request only the minimum permissions needed for the approved use case. Instagram account type, Meta app mode, business/page association, and app review can limit availability.
- X: request least-privilege OAuth 2.0 scopes; write/post scopes require explicit user consent and applicable X API access.
- Google/YouTube: requests `youtube` (manage YouTube account), `youtube.force-ssl` (edit/delete supported videos, ratings, comments and captions), and `yt-analytics.readonly` (read analytics). This enables broad YouTube Data API management, but does not guarantee every YouTube Studio or Content ID feature; each API method, channel eligibility, quota, and Google verification requirements still apply. Existing connections must use **Reconnect · update YouTube permissions** and consent to the expanded scopes.

## Database migration

The portal includes a transactional migration runner. The maintainer reported that migration 0002_social_integrations.sql completed successfully. Before re-running it, inspect the migration history and production database state. Do not use Drizzle push against production without reviewing the proposed SQL and taking a backup.

## Security and rollout checklist

- Use authorization-code OAuth with state validation; use PKCE where required.
- Keep access/refresh tokens server-side and encrypt them at rest.
- Never return tokens to the browser or log token values.
- Support disconnect/revocation and token refresh.
- Require explicit user confirmation before publishing, posting, or changing account content.
- Display a provider as connected only after the callback succeeds and a server-side connection record is stored.
- Complete provider app verification/review and authorize only accounts permitted by the provider's terms.

## Current implementation and deployment status

The server-side OAuth routes, state validation, encrypted token persistence, connection status UI, refresh/revoke controls, and route-level tests are implemented in source. Independent OAuth state-signing and token-encryption secrets are intended to be configured in Vercel. Confirm the current Vercel environment before relying on production connectivity. The production database migration was reported successful by the maintainer.

The source contains Google and GitHub OAuth configuration support. Environment-variable presence and successful authorization must be checked independently; no live account connection is assumed. Google OAuth now requests YouTube account-management, force-SSL management, and read-only analytics scopes. Existing Google connections must reconnect to grant the expanded permissions.

## Implemented OAuth flow and current limitations

The portal has authenticated connect routes:

- GET /api/integrations/meta/connect
- GET /api/integrations/x/connect
- GET /api/integrations/google/connect
- GET /api/integrations/github/connect

The matching callback routes are the redirect URIs listed above. OAuth state is random, hashed before storage, expires after ten minutes, and is consumed once. X and Google use PKCE. Access and refresh tokens are encrypted server-side with AES-256-GCM before storage. The authenticated status endpoint returns provider labels and connection metadata only; it never returns token ciphertext or plaintext.

Important limitations:

- Meta app review and business/page eligibility may be required for Instagram-related scopes. The current flow obtains a Meta user authorization and attempts to find a linked Instagram business account; it does not publish to Instagram or Facebook Pages.
- X and Google access tokens can be refreshed using the encrypted refresh grant; the account panel exposes a manual refresh action. Meta long-lived tokens require provider-specific reauthorization and are not automatically refreshed. The portal's Disconnect control asks the provider to revoke the stored grant before deleting its local encrypted record; if the provider does not confirm revocation, the local record is retained.
- YouTube OAuth permissions are requested, but this release does not yet expose YouTube Data API read/write actions (video listing/editing/upload/deletion, thumbnails, playlists, comments, or live controls). Do not treat the permission badge as proof those actions are implemented. Any future publishing or destructive action must require an explicit user confirmation.
- GitHub OAuth uses the `read:user` and `user:email` scopes to identify the authorized GitHub account. It does not grant private repository access or repository write permissions.
- ChatGPT consumer-account login is not part of this OAuth flow. An OpenAI API integration is separate and is not currently configured.
- GitHub account OAuth is supported in the portal for account identity only; terminal repository search remains public-repository-only. Private repository access and repository write actions are not enabled. Chrome has no extension/account integration in this release. Google AI Studio is accessed through the Gemini API key in the terminal, not through control of the AI Studio website.

### Apply the production database migration

From official-portal/, with the production database URL supplied only through your shell environment:

    $env:DATABASE_URL = "YOUR_DATABASE_URL"
    npm run db:migrate:social
    Remove-Item Env:DATABASE_URL

The runner applies only 0002_social_integrations.sql in a transaction and rolls back on failure. Do not paste the database URL into chat, source files, or commits.