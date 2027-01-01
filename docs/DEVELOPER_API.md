# NOT3METQ Developer API

Base URL: https://not3metq-official-portal.vercel.app/v1

The API key belongs to the signed-in NOT3METQ user who created it. It can only use that user's connected provider accounts. It never accesses the NOTQSHO owner account. Google/YouTube OAuth must be connected by the same user and the provider must have granted the required permissions.

## Create and protect a key

1. Sign in to the NOT3METQ portal and open Developer API.
2. Create a key and select only the scopes your app needs.
3. Copy the secret once. Only its hash is stored; it cannot be revealed again.
4. Store it as NOT3METQ_API_KEY in Google AI Studio Build settings. Do not put it in browser JavaScript, mobile app bundles, source control, screenshots, or public logs.
5. Revoke a key from the portal if it is exposed or no longer needed.
6. Apply the database changes from the official-portal directory with `npm run db:migrate:developer-api` after setting DATABASE_URL in your private local environment. Never commit the database URL.

## Authentication

Send the key in the HTTP Authorization header: `Authorization: Bearer ntq_live_your_secret`. Do not send the key as a URL query parameter.

## Available endpoints

| Method | Endpoint | Required scope |
|---|---|---|
| GET | /v1/me | google.profile.read |
| GET | /v1/github/profile | github.profile.read |
| GET | /v1/youtube/channel | youtube.channel.read |
| GET | /v1/youtube/videos | youtube.videos.read |
| GET | /v1/youtube/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD | youtube.analytics.read |
| GET | /v1/youtube/playlists | youtube.playlists.read |
| GET | /v1/youtube/videos/:id/comments | youtube.comments.read |
| PATCH | /v1/youtube/videos/:id | youtube.videos.write |

Video metadata PATCH requires `confirm: true`. Changing visibility to public or unlisted also requires `confirmPublish: true`. The gateway enforces a per-key 60-request limit in a 60-second fixed window. Requests beyond the limit receive HTTP 429 with `Retry-After: 60`.

## Example: read your GitHub profile

```bash
curl 'https://not3metq-official-portal.vercel.app/v1/github/profile' \
  -H "Authorization: Bearer $NOT3METQ_API_KEY"
```

## Example: list videos

```bash
curl 'https://not3metq-official-portal.vercel.app/v1/youtube/videos' \
  -H "Authorization: Bearer $NOT3METQ_API_KEY"
```

## Google AI Studio Build projects

Use the Build app's server-side secret setting for NOT3METQ_API_KEY. Call the gateway only from server-side code (for example, a Node server route), not directly from a public React component. The browser should call your own app route; your server route reads the secret and forwards the request to NOT3METQ. AI Studio does not automatically request a custom NOT3METQ key on its own: your app must provide its own configuration flow or rely on the secret configured by its owner.

## Current limitations

This is a scoped gateway, not a universal proxy for every Google, YouTube, GitHub, Cloudflare, or Gemini feature. The gateway exposes only the endpoints listed above. YouTube upload sessions, thumbnail changes, and other portal-only actions are not part of this `/v1` key gateway. GitHub access is read-only profile access; repository contents, issues, and write operations are not exposed. Broader Google APIs and Gemini generation proxying are not exposed by this version. Provider API availability, OAuth scopes, quotas, and platform restrictions still apply. No automatic publishing is performed by this gateway.