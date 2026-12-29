<div align="center">

# NOT3METQ

### A focused desktop assistant with a developer identity layer.

**Built by Yatharth Shrivastava · NOTQSHO**

[![Windows Installer](https://img.shields.io/badge/Windows-Installer-171923?style=for-the-badge&logo=windows)](https://github.com/yathgamingh-lang/NOT3METQ/actions/workflows/windows-csharp-assistant.yml)
[![Membership API](https://img.shields.io/badge/API-Render-6D4AFF?style=for-the-badge&logo=render)](https://notemetq-membership-api.onrender.com/health/ready)
[![Repository](https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github)](https://github.com/yathgamingh-lang/NOT3METQ)

[Windows build workflow](https://github.com/yathgamingh-lang/NOT3METQ/actions/workflows/windows-csharp-assistant.yml) · [Membership portal](https://notemetq-membership.onrender.com) · [API documentation](https://notemetq-membership-api.onrender.com/docs)

</div>

---

## Overview

NOT3METQ brings together a Windows desktop assistant build, a FREE/PREMIUM membership flow, and a public Developer Authority Card. The repository keeps the desktop source, browser portal, API, and reusable integration in clearly separated folders.

## Features

| Area | What it includes |
| --- | --- |
| Membership | Member registration, FREE selection, and PREMIUM activation |
| Authority Card | Display name, age visibility, role, profile image, signature, theme, and public identity QR |
| Windows installer | Self-contained .NET installer workflow and SHA-256 checksum |
| Web portal | Browser-based membership and card creation flow |
| API | FastAPI service with database-backed member and card records |

## Project structure

```text
NOT3METQ/
├── desktop-app/
│   ├── csharp-assistant/       # Windows assistant source archive and build output
│   └── src/                    # Membership API deployment source
├── desktop-integration/        # Reusable desktop membership integration
├── membership-api/             # API support and legacy service files
├── web/                        # Membership and Authority Card portal
├── docs/                       # Build and integration notes
└── .github/workflows/           # Windows installer automation
```

## Live endpoints

| Service | Link |
| --- | --- |
| Membership portal | https://notemetq-membership.onrender.com |
| Membership API | https://notemetq-membership-api.onrender.com |
| API readiness | https://notemetq-membership-api.onrender.com/health/ready |
| Interactive API docs | https://notemetq-membership-api.onrender.com/docs |

## Build the Windows installer

1. Open the [Windows installer workflow](https://github.com/yathgamingh-lang/NOT3METQ/actions/workflows/windows-csharp-assistant.yml).
2. Select the latest successful run on `main`.
3. Download the `NOT3METQ-CSharp-Assistant-Installer` artifact.
4. Extract the artifact ZIP to view the setup executable and checksum file.
5. Verify the SHA-256 checksum before installing.

The workflow builds from `desktop-app/csharp-assistant/NOT3METQ-source.zip`, runs the automated test suite, packages the installer, and uploads the output as a workflow artifact. A successful CI build is not the same as a digitally signed Windows release; unsigned builds may still show publisher or reputation warnings. Do not bypass Windows or browser security warnings.

## Membership and card flow

1. Register a member profile.
2. Choose FREE or activate PREMIUM with the private activation code.
3. PREMIUM members can create a Developer Authority Card.
4. The card's QR code opens its public identity page.

### Server configuration

Configure secrets only in the Render service environment:

- `DATABASE_URL`
- `NOTEMETQ_PREMIUM_ACTIVATION_CODE`
- `NOTEMETQ_ALLOWED_ORIGINS`

Never commit activation codes, database credentials, or member access tokens.

## Development notes

- The C# Windows assistant is built by the GitHub Actions workflow.
- The browser portal is served from `web/`.
- The membership API is deployed separately from the desktop application.
- Keep API validation and desktop request payloads aligned when changing membership or card fields.

## Ownership

**Product:** NOT3METQ  
**Organization:** NOTQSHO  
**Developer:** Yatharth Shrivastava

---

<div align="center">

**NOT3METQ · Built with care by NOTQSHO**

</div>
