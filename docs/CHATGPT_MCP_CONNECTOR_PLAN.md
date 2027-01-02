# NOT3METQ ChatGPT Connector — implementation plan

Status: Stage 1 implementation committed on `feature/chatgpt-mcp-connector` and proposed in draft PR #12. The read-only MCP endpoint is implemented in code but is not deployed or verified in a preview environment. OAuth 2.1 + PKCE protocol handling and the separate ChatGPT consent UI remain outstanding. Database and cryptographic foundations have now been added on the branch; they are not applied to any database.

## Product contract

- Public, free-to-use connector; every person connects their own NOT3METQ account.
- Keep the existing Firebase sign-in, mandatory two-step verification, SMTP, account records, and current integrations unchanged.
- Google sign-in authenticates the person to NOT3METQ. It is not, by itself, consent for ChatGPT. After sign-in and required MFA, show a separate NOT3METQ consent screen that names the requesting client and requested scopes.
- Issue short-lived, revocable, user-bound access tokens only after explicit consent. Never expose Firebase ID tokens, provider refresh tokens, or server secrets to ChatGPT.
- The connector must never inherit the NOTQSHO owner/admin account's access. All tool execution is scoped to the connected user's own account and grants.
- Read-only scopes are the initial release. Any write, publishing, moderation, deployment, deletion, billing, or other consequential action needs a separate narrowly scoped grant and a confirmation step at execution time.

## Proposed architecture

1. ChatGPT discovers a remote MCP endpoint at the portal's HTTPS origin (candidate path: `/mcp`; finalize after checking hosting/runtime constraints).
2. MCP transport authenticates using OAuth 2.1 Authorization Code + PKCE. The authorization server redirects to the existing portal sign-in experience.
3. After Firebase sign-in and the existing MFA gate, the user reviews the client identity, scope descriptions, and account being connected, then explicitly approves or denies.
4. The portal issues an opaque, high-entropy access token. Store only a cryptographic hash, plus user ID, client ID, scopes, expiry, revocation state, and audit metadata. Do not reuse the existing provider-token encryption format for access-token storage.
5. MCP requests validate token hash, expiry, revocation, client binding, and scopes on every request. Resolve the NOT3METQ user from the token; never accept a caller-supplied user ID as authority.
6. Tool handlers call existing per-user service functions. They must not accept arbitrary URLs, shell commands, SQL, filesystem paths, or generic proxy requests.
7. Add a connected-apps screen to list the client, approved scopes, last-used time, and revoke control. Record consent, tool invocation, denied-scope, and revocation events without logging credentials or sensitive payloads.

## Initial safe tool set

Start with tools that expose only the connected user's own non-sensitive account metadata and connection status. Add individual provider read tools only after verifying the existing provider service, scopes, ownership checks, and response redaction. Do not expose raw OAuth tokens, recovery codes, MFA secrets, email contents, private repository contents, or admin-only data.

## Required implementation checks

- Inspect the current database schema and migration conventions before adding tables.
- Inspect current auth middleware and preserve its MFA enforcement; do not add broad MFA exemptions.
- Verify Vercel's runtime/streaming support for the chosen MCP transport before selecting the endpoint implementation.
- Add tests for OAuth state and PKCE, consent denial, token hashing, expiry, revocation, cross-user isolation, scope enforcement, rate limits, and audit redaction.
- Run the portal test, lint, and production build commands before merging or deploying.
- Keep this work on `feature/chatgpt-mcp-connector`; do not deploy to production or change production environment variables as part of the initial implementation.

## ChatGPT availability caveat

Publishing a public MCP server does not guarantee that every ChatGPT plan can add arbitrary custom servers. Availability depends on OpenAI's current plan, workspace, and app-directory policies. The server should be independently usable by compatible MCP clients, and a ChatGPT directory submission is a separate review step.


## Delivery status

### Stage 1 — scoped read-only MCP endpoint (implemented on branch; validation pending)
- Added `/mcp` JSON-RPC endpoint with `initialize`, `ping`, `tools/list`, and `tools/call`.
- Added two key scopes: `not3metq.profile.read` and `not3metq.integrations.read`.
- Added `account_overview` and `integration_connections` tools, both restricted to the key owner's own account.
- Added Developer API UI controls, Vercel rewrite, docs, and a scope validation test.
- Draft PR: https://github.com/yathgamingh-lang/NOT3METQ/pull/12

### Stage 2 — foundations committed; protocol implementation still required
- Added idempotent migration `0006_chatgpt_oauth.sql` for OAuth clients, one-time authorization codes, and revocable access-token hashes. It is included in the opt-in developer API migration runner only; it is not in the automatic production build migration list and has not been run against any database.
- Added Drizzle models and tested source for high-entropy secrets, SHA-256 hashing, PKCE S256 verifier/challenge validation, constant-time string comparison, and strict read-only scope parsing. Tests have been authored but not executed.
- Still implement OAuth 2.1 Authorization Code + PKCE endpoints, client registration/metadata, exact redirect URI validation, state binding, token exchange, expiry/revocation, and replay protection.
- Add a consent screen after existing Google sign-in and MFA; the user must see the ChatGPT client identity and exact scopes before approval.
- Add Connected Apps management and revoke controls.
- Run tests, typecheck, and production build; verify the Vercel preview and MCP protocol interoperability before merge/deployment.
