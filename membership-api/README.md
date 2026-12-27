# NOTEMETQ Membership API

FastAPI service for NOTEMETQ FREE/PREMIUM membership and Developer Authority Cards.

## Render environment
- `DATABASE_URL`: Neon PostgreSQL connection string (server-side only).
- `NOTEMETQ_PREMIUM_ACTIVATION_CODE`: secret premium activation code (server-side only).
- `ALLOWED_ORIGINS`: comma-separated trusted website origins.

## Endpoints
- `GET /health/ready`
- `POST /v1/notemetq/register` { name, age }
- `GET /v1/notemetq/membership` (Bearer token)
- `POST /v1/notemetq/membership/select` (FREE)
- `POST /v1/notemetq/membership/activate` { activation_code } (Bearer token)
- `POST /v1/notemetq/cards` (PREMIUM, Bearer token)
- `GET /v1/notemetq/identity/{card_id}` (public QR identity)
- `GET /v1/notemetq/cards` (Bearer token)

Member tokens are returned once and stored as SHA-256 hashes. Premium activation is verified server-side using constant-time comparison.
