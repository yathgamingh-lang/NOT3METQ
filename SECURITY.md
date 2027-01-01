# Security policy

## Supported versions

Security fixes are prioritized for the current default branch (`main`) and the latest published NOT3METQ Terminal release. Older releases may not receive fixes.

## Reporting a vulnerability

Please do not publish exploitable vulnerability details, credentials, tokens, personal data, or proof-of-concept payloads in a public issue.

Use the maintainer's GitHub profile to request a private security contact. Include:
- A concise description and affected component.
- The impact and prerequisites.
- A minimal, non-destructive reproduction.
- Any suggested mitigation.

Do not access, modify, or retain another person's data while investigating. Allow reasonable time for triage and remediation before public disclosure.

## Secrets and account safety

Never commit or post API keys, OAuth client secrets, Firebase service credentials, database URLs, access/refresh tokens, activation codes, or private user data. If a secret is exposed, revoke or rotate it at its issuing provider immediately. Removing it from a later commit does not make the exposed credential safe.

## Project security boundaries

- Provider access is per-user and requires explicit authorization.
- Developer API keys are scoped and must not grant access to another user's connected accounts.
- Publishing, deletion, and moderation actions require explicit confirmation.
- Terminal pairing is not remote shell access.
