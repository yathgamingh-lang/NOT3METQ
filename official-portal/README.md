# NOT3METQ — Official Portal

**NOT3METQ — YOUR SOFTWARE. YOUR ECOSYSTEM.**

- **Developer:** Yatharth Shrivastava
- **Organization:** NOTQSHO
- **Official GitHub Repository:** https://github.com/yathgamingh-lang/NOT3METQ
- **Official Releases Page:** https://github.com/yathgamingh-lang/NOT3METQ/releases/latest
- **Official YouTube Channel:** https://youtube.com/@NOWEMPIREOFF

---

## Architecture

- **Frontend:** React 19, Vite, Tailwind CSS v4, TypeScript
- **Backend:** Express (`server.ts`) serving both `/api/*` endpoints and the compiled SPA bundle
- **Identity:** Firebase Authentication (Google Sign-In popup, Email/Password sign-up/login, password reset) verified cryptographically on every protected backend route via `firebase-admin`
- **Database:** PostgreSQL via Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`, `src/db/queries.ts`) — provisioned through the configured PostgreSQL provider
- **Private Proof Storage:** Subscription proof screenshots are validated via magic-byte inspection (PNG/JPEG/WebP, max 5 MB), stored isolated from public static directories, and served solely via authenticated owner/admin endpoints (`GET /api/proofs/:id/file`, `DELETE /api/proofs/:id/file`)

## Key Features

1. **Authentication Gate:** First screen requires Firebase sign-in or account creation.
2. **Latest NOT3METQ Release:** Fetches real release metadata from the GitHub API via `/api/release/latest`. Never fabricates version numbers or download links; falls back cleanly to the official GitHub releases page when unavailable.
3. **AI Premium Verification:** 5-step manual workflow (subscribe, confirm, upload private screenshot, pending manual review, admin approve/reject with unique backend-issued activation code or rejection note).
4. **Ecosystem Modules:** Locked `ONEKEY` and `NOT3METQ Terminal` Coming Soon showcases.
5. **Protected Admin Console:** Proof review queue, atomic code issuance & policy revocation, user directory, announcements, portal/release settings, and audit activity log.
6. **Legal & UX:** Profile & display name management, notifications inbox, Privacy Policy, Terms & Verification Policy, responsive mobile drawer, and custom 404 screen.

## Environment Variables

Firebase Authentication is already connected automatically via `firebase-applet-config.json`, so you do not need to enter any Firebase credentials.

Copy `.env.example` and configure optional or deployment-only values **only** in your hosting environment secrets (never commit `.env`):

- `SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_SSL`
- `DATABASE_URL` (production PostgreSQL connection string)
- `SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_SSL` (local development fallback)
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (for Drizzle schema pushes)
- `ADMIN_UID_ALLOWLIST`, `ADMIN_EMAIL_ALLOWLIST`
- `ACTIVATION_CODE_SECRET` (random secret, 16+ characters)
- `GITHUB_TOKEN` (optional read-only token for higher GitHub API rate limits)
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`
- `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_REDIRECT_URI`
- `INTEGRATION_STATE_SECRET`, `INTEGRATION_TOKEN_ENCRYPTION_KEY` (OAuth state and token encryption; server-side only)

## Enabling Email/Password Auth in Firebase

Google Sign-In is pre-configured. To enable Email/Password sign-up, login, and password resets:

1. Open the Firebase Console for your project.
2. Navigate to **Authentication → Sign-in method**.
3. Enable **Email/Password** and save.

## Deploying on Vercel

The official portal is configured for Vercel. Set the production environment variables in the Vercel project settings, ensure the Firebase authorized domain includes the production Vercel domain, and deploy from the connected Git repository. Keep database credentials, OAuth client secrets, and token-encryption secrets in Vercel Environment Variables only; never commit them. The Vercel deployment configuration is in `vercel.json`.

## Chrome Companion

A Chrome Manifest V3 page-summary companion is available in `../chrome-extension/`. See its README for local installation. It sends the active page text to Gemini only after the user clicks Summarize; the Gemini API key stays in local Chrome extension storage.

## Running Locally & Testing

```bash
npm install
npm run lint
npm test
npm run build
npm start
```
