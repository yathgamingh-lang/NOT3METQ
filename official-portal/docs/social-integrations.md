# NOT3METQ Social Integrations

This document defines the provider configuration contract. OAuth credentials must be stored only as server-side environment variables in Vercel. Never put provider secrets in Vite-prefixed variables, browser code, Git, issue comments, or chat.

## Providers and callback URLs

Primary production portal: https://not3metq-official-portal.vercel.app

GitHub OAuth is configured only on Vercel for this rollout. Create a GitHub OAuth App and use the exact Homepage URL `https://not3metq-official-portal.vercel.app` and Authorization callback URL `https://not3metq-official-portal.vercel.app/api/integrations/github/callback`.

| Provider | Vercel production callback | Required provider credentials |
| --- | --- | --- |
| Google / YouTube | https://not3metq-official-portal.vercel.app/api/integrations/google/callback | Google OAuth Client ID and Client Secret |
| GitHub | https://not3metq-official-portal.vercel.app/api/integrations/github/callback | GitHub OAuth App Client ID and Client Secret |

Register the exact callback URL for the host you intend to use in each provider's app configuration. Register the Vercel callback URL for production. Local development callbacks should use a separate OAuth app or separately registered redirect URI.

## Server environment variable names

Add provider credentials only in the hosting provider's server-side Environment Variables panel.

    INTEGRATION_STATE_SECRET=
    INTEGRATION_TOKEN_ENCRYPTION_KEY=

    GOOGLE_OAUTH_CLIENT_ID=
    GOOGLE_OAUTH_CLIENT_SECRET=
    GOOGLE_OAUTH_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/google/callback

    GITHUB_OAUTH_CLIENT_ID=
    GITHUB_OAUTH_CLIENT_SECRET=
    GITHUB_OAUTH_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/github/callback

Configure the variables in the Vercel project only. Keep Preview and Development targets limited to environments that are intentionally used. Do not copy those secret values into Git, issue comments, or chat.

For a fresh environment, generate independent high-entropy values for state signing and token encryption. The token encryption key must be 32 bytes, base64 encoded. Do not reuse Firebase credentials or Gemini API keys.

PowerShell command to generate one random 32-byte base64 value:

    [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))

Run it twice to generate independent values. Paste each value directly into the hosting provider's secret environment-variable field. The status endpoint checks only whether each value has an acceptable format; it never returns the values.

## Where to add provider credentials

- Vercel: open the NOT3METQ Vercel project → Settings → Environment Variables. Add relevant provider keys to Production (and Preview/Development only if those environments will be used).


Provider credentials are configured by name in Vercel, but their secret values are intentionally not inspected here. Do not send them in chat; enter or rotate them directly in the hosting dashboard.

## Requested permissions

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

The server-side Google and GitHub OAuth routes, state validation, encrypted token persistence, connection status UI, refresh/revoke controls, and route-level tests are implemented in source. Independent OAuth state-signing and token-encryption secrets are intended to be configured in Vercel. Confirm the current Vercel environment before relying on production connectivity. The production database migration was reported successful by the maintainer.

The source contains Google and GitHub OAuth configuration support. Environment-variable presence and successful authorization must be checked independently; no live account connection is assumed. Google OAuth now requests YouTube account-management, force-SSL management, and read-only analytics scopes. Existing Google connections must reconnect to grant the expanded permissions.

## YouTube API routes

All routes below require the signed-in Firebase user and use that user's encrypted Google OAuth grant on the server:

- `GET /api/youtube/channel` — channel details.
- `GET /api/youtube/videos` — recent uploads from the channel's uploads playlist.
- `GET /api/youtube/playlists` — owned playlists.
- `GET /api/youtube/videos/:id/comments` — comments for an owned video.
- `GET /api/youtube/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` — aggregate channel analytics.
- `PATCH /api/youtube/videos/:id` — title, description, tags, category and privacy.
- `POST /api/youtube/videos/:id/thumbnail` — replace a video's custom thumbnail with an authenticated JPEG/PNG upload under 2 MB.
- `POST /api/youtube/uploads/session` — creates a resumable upload session; the browser sends the selected file directly to Google's short-lived upload URL, so large video bytes do not pass through the Vercel function.
- `DELETE /api/youtube/videos/:id` — requires explicit confirmation.
- `GET /api/youtube/playlists/:id/items`, `POST /api/youtube/playlists/:id/items`, `PATCH /api/youtube/playlists/:id/items/:itemId`, and `DELETE /api/youtube/playlists/:id/items/:itemId` — list, add, reorder, and remove playlist videos.
- `POST /api/youtube/playlists`, `PATCH /api/youtube/playlists/:id`, and `DELETE /api/youtube/playlists/:id` — create, edit privacy/metadata, and delete playlists.
- `POST /api/youtube/comments/:id/replies`, `POST /api/youtube/comments/:id/moderation`, and `DELETE /api/youtube/comments/:id` — reply, moderate, and delete comments; reply/deletion require explicit confirmation.

The short-lived resumable upload URL is a narrowly scoped upload capability. It is returned only to the authenticated browser request, is not persisted or logged by the portal, and is not the Google OAuth access token.

## Implemented OAuth flow and current limitations

The portal has authenticated connect routes:

- GET /api/integrations/google/connect
- GET /api/integrations/github/connect

The matching callback routes are the redirect URIs listed above. OAuth state is random, hashed before storage, expires after ten minutes, and is consumed once. Google uses PKCE. Access and refresh tokens are encrypted server-side with AES-256-GCM before storage. The authenticated status endpoint returns provider labels and connection metadata only; it never returns token ciphertext or plaintext.

Important limitations:

- Google access tokens can be refreshed using the encrypted refresh grant. GitHub OAuth App tokens require reauthorization. The portal's Disconnect control asks the provider to revoke the stored grant before deleting its local encrypted record; if the provider does not confirm revocation, the local record is retained.
- The portal now exposes authenticated YouTube Data API operations for channel details, recent uploads via the channel uploads playlist, playlist listing/editing/deletion and playlist item add/remove/reordering, custom thumbnail replacement, video upload (resumable, private by default, with explicit publish confirmation), video metadata/privacy editing, video deletion, comment listing/moderation/deletion, and channel analytics (views, watch time, average view duration, subscriber gains/losses for the last 28 completed days). Destructive actions require an explicit confirmation in the UI and a server-side confirmation flag. Watermark uploads, live-stream controls, captions, community posts, monetization, copyright/Content ID, and every Studio-only setting are not implemented in this release. Custom video thumbnail replacement is supported for JPEG/PNG files under 2 MB. API quotas, channel eligibility, and Google verification still apply.
- GitHub OAuth uses the `read:user` and `user:email` scopes to identify the authorized GitHub account. It does not grant private repository access or repository write permissions.
- ChatGPT consumer-account login is not part of this OAuth flow. An OpenAI API integration is separate and is not currently configured.
- GitHub account OAuth is supported in the portal for account identity only; terminal repository search remains public-repository-only. Private repository access and repository write actions are not enabled. The repository includes a Chrome Manifest V3 companion in `chrome-extension/`. It reads the active tab only after the user clicks Summarize and sends the extracted text to Gemini; the API key is stored in Chrome local extension storage. This is not Chrome account OAuth and does not control browser settings or other accounts. Google AI Studio is used as the API-key/model setup surface through the Gemini API; the extension and terminal do not automate the AI Studio website.

### Apply the production database migration

From official-portal/, with the production database URL supplied only through your shell environment:

    $env:DATABASE_URL = "YOUR_DATABASE_URL"
    npm run db:migrate:social
    Remove-Item Env:DATABASE_URL

The runner applies only 0002_social_integrations.sql in a transaction and rolls back on failure. Do not paste the database URL into chat, source files, or commits.