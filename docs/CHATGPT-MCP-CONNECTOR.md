# NOT3METQ ChatGPT Connector

Status: implementation in progress. This document is the security and integration contract for the connector; it is not a claim that the public MCP endpoint is live.

## User journey

1. A member chooses NOT3METQ in ChatGPT.
2. ChatGPT is redirected to the official NOT3METQ authorization page.
3. The member signs in using the existing Google/Firebase sign-in.
4. Existing mandatory NOT3METQ MFA remains enforced. The connector must not add an MFA exemption.
5. NOT3METQ displays the exact requested scopes and tools.
6. The member explicitly approves or denies the connection.
7. NOT3METQ issues a short-lived, revocable authorization grant bound to that member and client.
8. Every MCP request is authorized against that grant and that member. No shared owner credential or cross-user lookup is permitted.

Google/Firebase sign-in proves the member's identity to NOT3METQ. It is not, by itself, consent for ChatGPT. The separate approval screen is mandatory.

## First release scope

The first release is read-only:
- `account.profile.read`
- `connections.list`
- `portal.release.read`

The allow-list lives in `src/lib/mcp-tool-catalog.ts`. The request handler must enforce each scope server-side; the catalogue alone does not grant access.

No arbitrary API proxy, shell/terminal execution, repository writes, email sending, deployments, billing changes, account administration, or destructive tools in v1.

## Required protocol work

- Implement MCP Streamable HTTP transport at a stable HTTPS endpoint (planned: `/mcp`).
- Implement OAuth authorization-server metadata and protected-resource metadata.
- Implement authorization-code flow with PKCE, exact redirect URI validation, one-time state/code use, short expiry, and token audience/client binding.
- Keep the MCP resource server separate from the existing Firebase ID-token API authentication.
- Store authorization grants hashed at rest; store only minimal metadata needed for revocation and audit.
- Validate bearer token, issuer, audience, expiry, client, user, grant status, and requested scope on every request.
- Add per-user rate limits, request-size limits, no-store responses, and audit events.
- Provide a member-facing connected-apps page to inspect scopes and revoke access.
- Keep all provider access tokens encrypted with the existing AES-256-GCM integration-token helper. Never expose them to ChatGPT.

## Approval and higher-risk operations

Any future write capability must be a separate scope, absent by default, with a clear action preview and explicit confirmation at the point of action. Production deploys, sending messages, changing visibility, deleting or modifying data, and other consequential operations require an additional confirmation step. Revocation must take effect immediately.

## Deployment and distribution

- Develop on `feat/chatgpt-mcp-connector`; do not push experimental work directly to production.
- Test protocol negotiation, OAuth state/PKCE, scope denial, user isolation, expiry, revocation, and rate limits.
- Deploy to a preview URL first. Promote only after tests and a human review.
- A public MCP server does not automatically make a custom connector available on every ChatGPT plan. ChatGPT account/workspace eligibility and any App Directory review are separate OpenAI-side requirements.
