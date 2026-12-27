# NOT3METQ

**Developer:** Yatharth Shrivastava  
**Organization:** NOTQSHO

This repository currently contains the NOTEMETQ membership service, membership web flow, and a reusable React desktop integration component.

## Live services

- Membership web flow: https://notemetq-membership.onrender.com
- Official portal membership page: https://notemetq-portal.onrender.com/membership.html
- Membership API: https://notemetq-membership-api.onrender.com
- API readiness: https://notemetq-membership-api.onrender.com/health/ready
- Neon project: https://console.neon.tech/app/projects/wandering-pine-44908124/branches/br-cold-union-bruv1qk1

## Repository layout

- `membership-api/` — FastAPI membership/licensing service. Render deploys this directory as a Docker web service.
- `web/` — standalone membership and Authority Card web flow. Render deploys this directory as a static site.
- `desktop-integration/` — reusable React membership component and integration notes for the Tauri desktop client.

## Membership flow

1. Register a member name and age.
2. Select FREE to continue to the downloads flow, or activate PREMIUM.
3. PREMIUM members can create a Developer Authority Card with photo, signature, theme, and a public QR identity.
4. Membership token is stored hashed in Neon; the client receives it once. Desktop integration should store it using the operating system credential store.

## Server-side configuration

Set these only in Render's environment settings; never add them to frontend source, desktop binaries, or commits:

- `DATABASE_URL` — Neon PostgreSQL connection string.
- `NOTEMETQ_PREMIUM_ACTIVATION_CODE` — premium activation secret.
- `ALLOWED_ORIGINS` — trusted browser origins.

## Desktop integration

See [desktop-integration/README.md](desktop-integration/README.md). The component must be mounted in the original desktop startup/setup route and use the desktop app's secure credential store.

## Build status

The membership API and web flow are deployed. The updated desktop source archive is available separately, but the full Tauri/Python desktop source tree is not yet committed to this repository. A Windows installer therefore cannot be built from GitHub yet. The Windows Actions workflow and build instructions are ready; see [docs/desktop-build.md](docs/desktop-build.md). Once the full desktop source is added under `frontend/`, the workflow can produce a downloadable NSIS installer artifact. It does not publish a GitHub Release.
