# NOTEMETQ Membership Backend

The NOTEMETQ licensing API is mounted in the existing FastAPI server under `/v1/notemetq`.
It is a separate membership subsystem and does not replace the app's existing authentication.

## Server configuration

Set `NOTEMETQ_PREMIUM_ACTIVATION_CODE` in the server's secret/environment settings. Do not
put the value in frontend variables, source files, GitHub Actions logs, or the desktop EXE.
The server compares the submitted code in constant time. The code supplied to the server
operator should be a long random value; rotate it if it is disclosed.

Membership data uses Neon PostgreSQL when `NOTEMETQ_DATABASE_URL` (or `DATABASE_URL`) is set.
Local development falls back to SQLite at `$OPENJARVIS_HOME/notemetq/membership.sqlite3`.
Use the Neon pooled connection string in Render and keep it server-side; never expose it in a
frontend variable or desktop bundle.

## API flow

1. `POST /v1/notemetq/register` with `{ "name": "...", "age": 18 }` creates a member and returns a one-time bearer access token. Store it securely on the client; it cannot be recovered from the database.
2. `POST /v1/notemetq/membership/select` with `{ "plan": "free" }` selects FREE. The response's `next` value is `zip`.
3. `POST /v1/notemetq/membership/activate` with `{ "activation_code": "..." }` validates the server-side secret and changes the member plan to PREMIUM. The response's `next` value is `authority-card`.
4. `POST /v1/notemetq/cards` creates a Developer Authority Card for a PREMIUM member. Photo and signature are currently supplied as URLs; upload/storage integration is a separate deployment step.
5. `GET /v1/notemetq/identity/{card_id}` returns the public identity payload suitable for a QR code. Generate the QR in the client using the deployed absolute URL.

Authenticated endpoints require `Authorization: Bearer <access_token>`.

## Important scope notes

- This is activation-code based premium access, not payment processing or a recurring billing subscription.
- The initial shared activation secret is a bootstrap mechanism. For production sales, issue individual, expiring, revocable codes and connect a payment provider. Do not reuse a short or guessable code.
- Account email/password, password recovery, admin dashboard, rate limiting, image uploads, QR rendering, and card printing UI are not included in this backend module yet.
- The API does not silently grant premium if the server secret is missing; it returns HTTP 503.

## Separate backend deployment

A standalone FastAPI entrypoint is available at `ultron.server.notemetq_app:app` and a dedicated
container definition is in `deploy/docker/Dockerfile.notemetq`. `render.notemetq.yaml` is a
separate Render Blueprint; it is intentionally not merged into the existing Render service.
The Render blueprint uses a free web-service plan and Neon for durable database storage.
The API is not deployed until its source is pushed to a Git repository and connected to Render.
Set `NOTEMETQ_ALLOWED_ORIGINS` to a comma-separated list of exact website origins.
