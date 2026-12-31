<div align="center">

# NOT3METQ

### Official portal, NOT3METQ Terminal, and Windows assistant ecosystem.

**Organization: NOTQSHO · Developer: Yatharth Shrivastava**

[![Official Portal](https://img.shields.io/badge/Official-Portal-171923?style=for-the-badge)](https://not3metq-official-portal.vercel.app)
[![Terminal](https://img.shields.io/badge/Terminal-v0.4.2-D4AF37?style=for-the-badge)](https://github.com/yathgamingh-lang/NOT3METQ/tree/main/terminal-cli)
[![Source](https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github)](https://github.com/yathgamingh-lang/NOT3METQ)

[Official portal](https://not3metq-official-portal.vercel.app) · [Terminal source](https://github.com/yathgamingh-lang/NOT3METQ/tree/main/terminal-cli) · [GitHub Actions](https://github.com/yathgamingh-lang/NOT3METQ/actions)

</div>

---

## Product overview

NOT3METQ is the NOTQSHO software ecosystem maintained by **Yatharth Shrivastava**. This repository contains the official web portal, the NOT3METQ Terminal CLI, and the Windows desktop assistant source/workflows.

| Component | Purpose |
| --- | --- |
| Official portal | Account profile, membership information, announcements, developer information, release links, and terminal pairing |
| NOT3METQ Terminal v0.4.2 | Gemini-backed AI prompts, account pairing, connected-device management, and curated Windows diagnostics |
| Connected Devices | View linked terminals in the signed-in profile and revoke device credentials |
| Windows desktop assistant | Separate desktop source and build workflows under `desktop-app/` |

## Official portal

Open: https://not3metq-official-portal.vercel.app

The portal uses Firebase authentication and the configured server database for account-backed features. The signed-in Profile page includes a Connected Devices section for reviewing and revoking paired terminal credentials.

## NOT3METQ Terminal

**Requirements:** Windows, Node.js 20 or newer, and a Google AI Studio API key for AI prompts.

Install from PowerShell:

```powershell
irm https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal/install.ps1 | iex
```

Open a new CMD window and run:

```cmd
not3 setup
not3 status
not3 commands
not3 doctor
not3 pair
not3
```

- `not3 setup` stores the Gemini API key locally in the user's configuration directory.
- `not3 pair` links the terminal to the signed-in portal account after explicit approval.
- `not3 status` reports local setup and checks the device credential when online.
- `not3 unpair` attempts server-side credential revocation before clearing local pairing data.
- `not3 commands` lists the curated diagnostic catalogue.
- `not3 run <command>` requires typing `YES` before a supported diagnostic runs.
- Arbitrary shell commands are disabled. Pairing does not enable remote command execution or remote control.

The current AI backend is the Google Gemini API. NOT3METQ AI is the product identity; NOTQSHO is the organization and Yatharth Shrivastava is the developer. The underlying foundation model is not claimed as trained or owned by NOTQSHO.

The installer checks package identity, the expected release version, and JavaScript syntax before replacing the CLI files. It is not digitally signed and does not currently verify GitHub provenance attestations on the client.

## Repository layout

```text
NOT3METQ/
├── official-portal/       # Vite + Express official portal
├── terminal-cli/          # NOT3METQ Terminal CLI package
├── terminal/              # Windows PowerShell installer
├── desktop-app/           # Windows desktop assistant source and workflows
├── desktop-integration/   # Desktop integration sources
├── membership-api/        # Legacy/related membership API files
├── web/                   # Legacy/related web portal files
└── .github/workflows/     # CI and desktop build workflows
```

## Development checks

Terminal CLI:

```powershell
cd terminal-cli
npm test
node --check .\bin\not3.js
```

Official portal:

```powershell
cd official-portal
npm install
npm test
npm run lint
npm run build
```

The GitHub Actions workflow runs Windows CLI checks, packaging/provenance attestation, installer syntax validation, and portal tests/lint/build. Check the [Actions page](https://github.com/yathgamingh-lang/NOT3METQ/actions) for the latest result before treating a commit as verified.

## Security notes

- Never commit API keys, Firebase service credentials, database URLs, activation codes, or user tokens.
- The Gemini API key is stored locally by the terminal and is not sent to the portal.
- Device credentials are stored hashed in the portal database; the raw credential is returned to the paired terminal once.
- Revoking a device invalidates its credential. This does not grant or provide remote shell access.
- The Windows installer is currently unsigned. Verify the source and inspect the script before running it.

## Ownership

**Product:** NOT3METQ  
**Organization:** NOTQSHO  
**Developer:** Yatharth Shrivastava

