# NOT3METQ release and integration readiness

This document separates repository changes from external account configuration. A source-code commit does not activate provider credentials, run database migrations, or deploy the portal.

## Repository metadata
The repository remains public. GitHub About description, website, and topics must be set in **Settings → General → Social preview / About** by a repository administrator if the connected GitHub integration does not expose repository metadata updates.

Suggested description:
> NOT3METQ — A developer ecosystem featuring a Windows AI terminal, official portal, and scoped developer API.

Website: https://not3metq-official-portal.vercel.app

Suggested topics: not3metq, ai-terminal, gemini, developer-tools, windows, api, vercel, open-source.

GitHub does not provide an independent visibility switch for hiding only the Actions tab of a public repository. Keep the repository public; do not change repository visibility to hide Actions.

## Database activation
From `official-portal/`, run `npm run db:migrate:developer-api` only in a trusted environment with the correct `DATABASE_URL` configured privately. Confirm the migration result in the database before enabling the API dashboard for users. Never paste or commit database credentials.

## OAuth and hosting configuration
Configure Google and GitHub OAuth credentials in their provider consoles and Vercel's encrypted environment-variable settings. Confirm callback URLs, enabled APIs, consent-screen configuration, and requested scopes. Re-authorize accounts after scope changes. Do not commit secrets or use browser-exposed environment variables for server credentials.

## API scope
The current developer gateway is intentionally limited to the endpoints documented in [DEVELOPER_API.md](DEVELOPER_API.md). GitHub write endpoints, broader Google APIs, and Gemini generation proxying are not implemented by this baseline. Add each provider capability only with per-user OAuth ownership checks, least-privilege scopes, rate limits, auditability, and explicit confirmation for consequential writes.

## Deployment and verification
Deployment is a separate, deliberate action. Check Vercel build/deployment status and runtime logs after configuration is complete. Run the repository's tests, lint, and production build only in the final verification phase. Do not mark this release verified until those checks pass.
