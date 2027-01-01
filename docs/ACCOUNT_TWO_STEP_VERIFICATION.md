# NOT3METQ Mandatory Account Two-Step Verification

All portal accounts must enroll an authenticator by **20 January 2027**. The portal uses a real TOTP authenticator (RFC 6238), compatible with Google Authenticator, Microsoft Authenticator, 1Password, and other compatible apps.

## Enrollment flow

1. The signed-in account receives a six-digit email verification code. It expires after ten minutes and has a five-attempt limit.
2. The server creates a unique 160-bit authenticator secret and returns an `otpauth://` enrollment URI. The portal renders its QR code locally; the manual secret is shown as a fallback.
3. The user enters a live six-digit TOTP code. The server verifies it with a 30-second period and a narrow clock-drift window before enabling the authenticator.
4. The server generates ten single-use recovery codes. Only hashes are stored. The user must copy or download the codes and type `OK` before setup is acknowledged.
5. Each subsequent portal sign-in requires a fresh authenticator or one-time recovery code. A successful challenge creates a 12-hour HttpOnly, Secure, SameSite=Lax MFA session cookie.

## Required production configuration

Add these server-only variables to the Vercel project for Production:

- `RESEND_API_KEY`: API key from a Resend account with a verified sending domain.
- `SECURITY_EMAIL_FROM`: a sender address on that verified domain, for example `NOT3METQ Security <security@your-verified-domain.example>`.

Do not use a placeholder sender domain. Do not expose the Resend key in frontend variables (such as `VITE_*`), source control, or browser code.

Existing `INTEGRATION_STATE_SECRET` (at least 32 bytes) and `INTEGRATION_TOKEN_ENCRYPTION_KEY` (base64 for 32 random bytes) protect the MFA digest and encrypted authenticator secret. Keep them private.

## Database

Migration `0005_account_mfa.sql` creates the per-account MFA table. From a trusted local checkout linked to the correct Vercel project, pull production environment values into the ignored local file, then run the migration bundle from `official-portal`:

```bash
vercel link --project not3metq-official-portal --scope nowempireoff
vercel env pull .env.local --environment=production
npm run db:migrate:developer-api
```

The migration runner reads `official-portal/.env.local`. Keep that file private and never commit or share it.

The migration runner applies migrations 0003, 0004, and 0005 in one transaction. Do not paste database credentials into chat or commit them.

## Recovery and lockout

Recovery codes are shown once and stored as hashes. Each code is single-use. If the user loses the displayed set before acknowledging it, they must verify their authenticator again to regenerate a fresh set. A recovery code can be used for sign-in and is consumed when accepted.

Before the deadline, users can continue using the portal while the setup reminder is displayed. After 20 January 2027 (India time), protected account APIs are locked until enrollment and recovery-code acknowledgement are complete. Once enrolled, each new browser session must pass an MFA challenge. This is a reversible security lock, not account deletion. Admins should provide a verified recovery process before any irreversible account action.

## Important deployment note

Email-code delivery remains unavailable until the two Resend variables above are configured and the database migration is applied. OAuth configuration does not provide an email delivery service. Do not tell users enrollment is live until these production prerequisites and the deployment have been verified.
