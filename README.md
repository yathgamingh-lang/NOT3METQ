# NOT3METQ

**Developer:** Yatharth Shrivastava  
**Organization:** NOTQSHO

This repository contains the existing NOTEMETQ membership service and web flow, a reusable React desktop integration component, and a separate NOT3METQ C# Windows AI-assistant source with its own installer workflow.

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
- `desktop-app/csharp-assistant/` — rebranded C#/.NET desktop AI assistant source and self-contained Windows installer build.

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

The membership API and web flow are deployed. The NOT3METQ C# assistant source is now stored under `desktop-app/csharp-assistant/`. The separate **NOT3METQ C# Assistant Installer** workflow builds `NOT3METQ-Setup-0.9.0.exe` and uploads it as a GitHub Actions artifact. The Tauri/Python desktop source is still a separate track; its existing `Windows desktop build` workflow continues to require `desktop-app/frontend/`. See [docs/desktop-build.md](docs/desktop-build.md).
