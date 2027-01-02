# NOT3METQ Developer API

Base URL: `https://not3metq-official-portal.vercel.app/v1`

The API key belongs to the signed-in NOT3METQ user who created it. It can only use that user's connected provider accounts. It never accesses the NOTQSHO owner account. Google/YouTube OAuth must be connected by the same user and the provider must have granted the required permissions.

## Create and protect a key

1. Sign in to the NOT3METQ portal and open Developer API.
2. Create a key and select only the scopes your app needs.
3. Copy the secret once. Only its SHA-256 hash is stored; it cannot be revealed again.
4. Store it as `NOT3METQ_API_KEY` in a server-side secret store. Do not put it in browser JavaScript, mobile app bundles, source control, screenshots, or public logs.
5. Revoke a key from the portal if it is exposed or no longer needed.
6. Apply database migrations from the `official-portal` directory with `npm run db:migrate:developer-api` after setting `DATABASE_URL` in a private environment. The migration runner applies migrations 0003 and 0004 in one transaction. Never commit or paste the database URL.

## Authentication and limits

Send the key in the HTTP Authorization header: `Authorization: Bearer ntq_live_your_secret`. Do not send the key as a URL query parameter.

Each key is limited to 60 requests in a fixed 60-second window. Requests over the limit receive HTTP 429 and `Retry-After: 60`. The key's last-used time and current rate window are stored server-side. Revoked keys stop authenticating immediately.

Common responses:
- `401`: missing, invalid, or revoked key.
- `403`: key does not include the endpoint's required scope.
- `409`: provider account is not connected or provider operation failed.
- `429`: per-key rate limit exceeded.
- `502`: an upstream provider request failed.
- `503`: API key authentication or database service is temporarily unavailable.

## Available endpoints

| Method | Endpoint | Required scope |
|---|---|---|
| GET | `/v1/me` | `google.profile.read` |
| GET | `/v1/github/profile` | `github.profile.read` |
| GET | `/v1/youtube/channel` | `youtube.channel.read` |
| GET | `/v1/youtube/videos` | `youtube.videos.read` |
| GET | `/v1/youtube/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | `youtube.analytics.read` |
| GET | `/v1/youtube/playlists` | `youtube.playlists.read` |
| GET | `/v1/youtube/videos/:id/comments` | `youtube.comments.read` |
| PATCH | `/v1/youtube/videos/:id` | `youtube.videos.write` |

YouTube list endpoints return provider pagination data where supported. Pass the returned page token as the `pageToken` query parameter to continue listing. Analytics requires valid `startDate` and `endDate` values in `YYYY-MM-DD` format.

Video metadata PATCH accepts `title`, `description`, `tags`, `categoryId`, and/or `privacyStatus`. It requires `confirm: true`. Changing visibility to `public` or `unlisted` also requires `confirmPublish: true`. These are explicit confirmations; the gateway does not automatically publish content.

## Examples

Read your GitHub profile:

```bash
curl 'https://not3metq-official-portal.vercel.app/v1/github/profile' \
  -H "Authorization: Bearer $NOT3METQ_API_KEY"
```

List your YouTube videos:

```bash
curl 'https://not3metq-official-portal.vercel.app/v1/youtube/videos' \
  -H "Authorization: Bearer $NOT3METQ_API_KEY"
```

Read YouTube analytics:

```bash
curl 'https://not3metq-official-portal.vercel.app/v1/youtube/analytics?startDate=2026-12-01&endDate=2026-12-31' \
  -H "Authorization: Bearer $NOT3METQ_API_KEY"
```

Update a video's title (does not change visibility):

```bash
curl -X PATCH 'https://not3metq-official-portal.vercel.app/v1/youtube/videos/VIDEO_ID' \
  -H "Authorization: Bearer $NOT3METQ_API_KEY" \
  -H 'Content-Type: application/json' \
  --data '{"title":"Updated title","confirm":true}'
```

## MCP connector (initial read-only release)

Endpoint: `https://not3metq-official-portal.vercel.app/mcp`

The MCP endpoint currently authenticates with a NOT3METQ developer API key in the HTTP Bearer authorization header. Create the key only after signing in to your own portal account and completing the existing MFA requirement. Grant only the MCP scopes required by the client:

- `not3metq.profile.read`: read your own display name, account email, membership status, premium status, and account creation date.
- `not3metq.integrations.read`: list your own connected provider names, account labels, granted provider scopes, and connection timestamps. Provider access/refresh tokens are never returned.

Supported MCP methods in this first release: `initialize`, `ping`, `tools/list`, and `tools/call`. Available tools are filtered by the key's scopes. The connector does not expose write, deployment, deletion, billing, arbitrary URL fetch, shell, SQL, or admin operations.

The API key is user-owned, revocable from the Developer API section, stored as a SHA-256 hash, and subject to the existing per-key rate limit. Keep the secret server-side and never paste it into public chats or browser code.

**OAuth implementation status:** The feature branch now includes OAuth authorization-server metadata, dynamic public-client registration, Authorization Code + PKCE S256 exchange, a NOT3METQ consent screen after portal sign-in and existing MFA checks, one-hour hashed access tokens, a revocation endpoint, and OAuth bearer authentication at `/mcp`. This is committed to the feature branch only; it has not been preview-verified, and the migration has not been applied to production. A Connected Apps management view with per-user disconnect controls is now included. Full automated protocol/security tests and preview verification remain outstanding. ChatGPT plan/workspace support for arbitrary custom MCP servers varies; public hosting does not guarantee availability on every plan.

## Google AI Studio Build projects

Use the Build app's server-side secret setting for `NOT3METQ_API_KEY`. Call the gateway only from server-side code (for example, a Node server route), not directly from a public React component. The browser should call your own app route; your server route reads the secret and forwards the request to NOT3METQ. AI Studio does not automatically request a custom NOT3METQ key on its own: your app must provide its own configuration flow or rely on the secret configured by its owner.

## Scope and provider boundaries

This is a scoped gateway, not a universal proxy for every Google, YouTube, GitHub, Cloudflare, or Gemini feature. It exposes only the endpoints listed above. YouTube upload sessions, thumbnail changes, and other portal-only actions are not part of this `/v1` key gateway. GitHub access is read-only profile access; repository contents, issues, and write operations are not exposed. Broader Google APIs and Gemini generation proxying are not exposed by this version. Provider API availability, OAuth scopes, quotas, and platform restrictions still apply. No automatic publishing is performed by this gateway.
