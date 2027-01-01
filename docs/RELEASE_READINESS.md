# NOT3METQ release and integration readiness

This checklist separates work that can be completed in the repository from actions that require owner-controlled provider accounts or a deliberate deployment. The repository remains public; do not change visibility.

## Completed in source

- Official portal, terminal, device pairing, Google/GitHub OAuth flows, and scoped per-user Developer API are documented.
- Developer API keys are stored as SHA-256 hashes, shown once at creation, revocable, scoped, and rate-limited.
- Google/YouTube and GitHub API calls are bound to the signed-in user's own provider connection.
- Consequential YouTube metadata and upload actions retain explicit confirmation; public/unlisted changes require a separate publish confirmation.
- The terminal does not expose arbitrary remote shell execution.
- The canonical production portal URL is `https://not3metq-official-portal.vercel.app`.

## External tasks still requiring account access

### GitHub repository About metadata

The repository is public. The connected GitHub tool available for this work does not expose a repository About-metadata write operation, so description, website, and topics remain owner/admin actions in GitHub repository **Settings → General → About**.

Suggested description:
> NOT3METQ — A developer ecosystem featuring a Windows AI terminal, official portal, and scoped developer API.

Website: https://not3metq-official-portal.vercel.app

Suggested topics: `not3metq`, `ai-terminal`, `gemini`, `developer-tools`, `windows`, `api`, `vercel`, `open-source`.

GitHub does not provide an independent visibility switch for hiding only the Actions tab of a public repository. Keep the repository public.

### Vercel environment values

Environment-variable names and records can be listed, but Vercel masks encrypted values in the connected tool response. A listed secret is not proof that its value is correct or usable. Confirm each value inside Vercel without sharing it in chat:

- Google OAuth: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`.
- GitHub OAuth: `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_REDIRECT_URI`.
- Shared server security: `INTEGRATION_STATE_SECRET` (at least 32 UTF-8 bytes), `INTEGRATION_TOKEN_ENCRYPTION_KEY` (base64 encoding of exactly 32 random bytes).
- Database: `DATABASE_URL`.
- Activation/admin configuration: `ACTIVATION_CODE_SECRET`, `ADMIN_EMAIL_ALLOWLIST`, and/or `ADMIN_UID_ALLOWLIST`, according to the configured admin account.

The callback URLs must exactly match the provider-console redirect URIs:

- Google: `https://not3metq-official-portal.vercel.app/api/integrations/google/callback`
- GitHub: `https://not3metq-official-portal.vercel.app/api/integrations/github/callback`

`APP_URL` should be `https://not3metq-official-portal.vercel.app`. Do not add a `GEMINI_API_KEY` expecting a portal proxy: Gemini generation proxying is not implemented by this Developer API baseline. The terminal's Gemini key remains local to each terminal user.

### Database activation

The developer API migrations are committed but have not been run against the production database. From `official-portal/`, run `npm run db:migrate:developer-api` only in a trusted environment with the correct `DATABASE_URL` configured privately. Confirm the migration result in the database before enabling the API dashboard for users. Never paste or commit database credentials.

### Provider authorization

Google and GitHub OAuth credentials must be created/verified in their provider consoles. Enable the relevant Google APIs, configure the consent screen and callback URLs, and authorize each user account. A successful environment-variable setup does not mean a provider account is connected. YouTube capabilities remain subject to granted scopes, API quotas, channel eligibility, and platform restrictions.

## API scope and limitations

The Developer API is a scoped gateway, not a universal proxy. It currently exposes Google profile, GitHub profile, and documented YouTube channel/video/analytics/playlist/comment-read endpoints, plus confirmed YouTube video metadata updates. It does not expose GitHub repository write access, broad Google account control, or Gemini generation proxying. Do not describe it as full YouTube Studio control.

## Verification and deployment

No final test/lint/build pass is recorded for the current pending configuration, and no new deployment has been made as part of this checklist. Run the repository tests, lint, and production build only after source and private configuration are complete. Deployment is a separate deliberate action; check Vercel build/deployment status and runtime logs afterward. Do not mark this release verified until those checks pass.
