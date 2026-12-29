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
- **Database:** PostgreSQL via Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`, `src/db/queries.ts`) — provisioned with Cloud SQL for PostgreSQL in this environment and ready for Neon PostgreSQL on Render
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
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (for Drizzle schema pushes)
- `ADMIN_UID_ALLOWLIST`, `ADMIN_EMAIL_ALLOWLIST`
- `ACTIVATION_CODE_SECRET` (random secret, 16+ characters)
- `GITHUB_TOKEN` (optional read-only token for higher GitHub API rate limits)

## Enabling Email/Password Auth in Firebase

Google Sign-In is pre-configured. To enable Email/Password sign-up, login, and password resets:

1. Open the Firebase Console for your project.
2. Navigate to **Authentication → Sign-in method**.
3. Enable **Email/Password** and save.

## Deploying to Render with Neon PostgreSQL

1. Create a PostgreSQL database on [Neon](https://neon.tech) and copy its connection parameters (`host`, `database`, `role`, `password`).
2. Push the schema using Drizzle Kit (`npx drizzle-kit push --config=src/db/drizzle.config.ts`).
3. Create a Web Service on Render using the included `render.yaml` blueprint.
4. Set `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_SSL=true`, `ADMIN_UID_ALLOWLIST`, `ADMIN_EMAIL_ALLOWLIST`, and `ACTIVATION_CODE_SECRET` in Render's Environment dashboard.
5. Add your Render domain to **Firebase Console → Authentication → Settings → Authorized domains**.

## Running Locally & Testing

```bash
npm install
npm run lint
npm test
npm run build
npm start
```
