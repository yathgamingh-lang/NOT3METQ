# Production setup checklist

Never paste credentials into GitHub issues, commits, chat, or browser-side `VITE_*` variables. Add them only to the server-side secret stores below.

## 1. Vercel environment variables

In Vercel → `not3metq-official-portal` → Settings → Environment Variables, add these for **Production** (and Preview only if you are deliberately testing there):

Shared OAuth security:
- `INTEGRATION_STATE_SECRET` — at least 32 random bytes, encoded as a long secret string.
- `INTEGRATION_TOKEN_ENCRYPTION_KEY` — base64 encoding of exactly 32 random bytes.

Generate independent values locally in PowerShell (copy each output directly into the matching Vercel secret field; never send them in chat):

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

Google / YouTube:
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/google/callback`

GitHub account identity:
- `GITHUB_OAUTH_CLIENT_ID`
- `GITHUB_OAUTH_CLIENT_SECRET`
- `GITHUB_OAUTH_REDIRECT_URI=https://not3metq-official-portal.vercel.app/api/integrations/github/callback`

Also ensure the existing `DATABASE_URL` is present. The provider app must allowlist the exact matching callback URL. Provider app review, scopes, API enablement, and account eligibility remain controlled by each provider.

## 2. Apply the OAuth database migration

In GitHub → repository `NOT3METQ` → Settings → Secrets and variables → Actions → New repository secret, add:
- `DATABASE_URL` — the production PostgreSQL connection string.

If the database needs a separate SSL flag, add the Actions variable `SQL_SSL=true`.

Then open Actions → **Apply NOT3METQ social integrations migration** → Run workflow. The runner executes migration 0002 in a transaction and fails if the database URL is missing.

## 3. Publish the current terminal CLI version

The repository's current terminal CLI version is recorded in `terminal-cli/package.json`. Check the npm registry for that exact version before publishing; do not republish an existing version.

For initial publication, add an npm automation token as GitHub Actions repository secret `NPM_TOKEN`, then run Actions → **Publish NOT3METQ Terminal to npm**. After the first publish, configure npm trusted publishing for this repository/workflow and remove the bootstrap token. Do not share the token in chat.

## 4. Deployment and live approval checks

Deploy only after the source implementation is complete. The Vercel build command runs the portal test suite before building; inspect the latest deployment logs and require a READY production deployment before live OAuth verification. Keep testing and live account authorization as the final rollout stage.

The authenticated Premium approval test must be run by an authorised admin session against a real pending test submission. Unauthenticated route guards are covered by automated tests; do not bypass admin authentication for a live test.

## 5. Chrome Companion

The Chrome Manifest V3 source is in `chrome-extension/`. The manual **Package NOT3METQ Chrome Companion** workflow creates a ZIP artifact. Load the unpacked folder in Chrome for local use; entering the Gemini API key in the extension options stores it only in that Chrome profile's extension storage.

## 6. ChatGPT vs OpenAI API

A consumer ChatGPT account cannot be linked as a login/token source for the Gemini-backed terminal. An OpenAI API integration is a separate provider integration and requires its own API credentials and billing; it is not ChatGPT account login.
