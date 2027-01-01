<div align="center">

# NOT3METQ

<p align="center">
  <img src="docs/assets/not3metq-overview.svg" alt="NOT3METQ ecosystem overview: portal, Windows terminal, and scoped developer API" width="100%" />
</p>

<p align="center">
  <a href="https://not3metq-official-portal.vercel.app"><strong>Open portal →</strong></a>
  · <a href="CONTRIBUTING.md">Contribute</a>
  · <a href="https://github.com/yathgamingh-lang/NOT3METQ/issues">Report an issue</a>
  · <a href="https://github.com/yathgamingh-lang/NOT3METQ/actions">Public Actions</a>
</p>

### Official portal, NOT3METQ Terminal, and Windows assistant ecosystem.

**Organization: NOTQSHO · Developer: Yatharth Shrivastava**

[![Official Portal](https://img.shields.io/badge/Official-Portal-171923?style=for-the-badge)](https://not3metq-official-portal.vercel.app)
[![Terminal](https://img.shields.io/badge/Terminal-v0.4.5-D4AF37?style=for-the-badge)](https://www.npmjs.com/package/not3metq-terminal)
[![Source](https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github)](https://github.com/yathgamingh-lang/NOT3METQ)

</div>

---

## Product overview

NOT3METQ is the NOTQSHO software ecosystem maintained by **Yatharth Shrivastava**. This repository contains the official web portal, NOT3METQ Terminal CLI, and Windows desktop assistant source/workflows.

| Component | Purpose |
| --- | --- |
| Official portal | Account profile, membership information, announcements, developer information, release links, and terminal pairing |
| NOT3METQ Terminal v0.4.5 | Gemini-backed AI prompts, account pairing, connected-device management, and curated Windows diagnostics |
| Connected Devices | View linked terminals in the signed-in profile and revoke device credentials |
| Developer API | Scoped per-user keys for the currently implemented Google/YouTube gateway endpoints |
| Windows desktop assistant | Desktop source and build workflows under `desktop-app/` |

## Official portal and demo

- **Portal:** https://not3metq-official-portal.vercel.app
- **Repository:** https://github.com/yathgamingh-lang/NOT3METQ
- **Terminal package:** https://www.npmjs.com/package/not3metq-terminal

The portal is the hosted entry point. Account features require sign-in; provider features require each user to authorize their own provider account. The portal does not grant access to another user's accounts. Deployment status can change; check the public [Actions page](https://github.com/yathgamingh-lang/NOT3METQ/actions) and the Vercel portal before relying on a release.

## Quick start

Requirements: Windows and Node.js 20 or newer.

```cmd
npm install -g not3metq-terminal@0.4.5
not3 setup
not3 status
not3
```

To explore the portal, open the [official portal](https://not3metq-official-portal.vercel.app). To contribute code, follow [CONTRIBUTING.md](CONTRIBUTING.md). For common setup and pairing problems, see the [Terminal troubleshooting guide](docs/TROUBLESHOOTING.md).

## Developer API

The portal includes a scoped NOT3METQ Developer API key dashboard. Keys are tied to the creating user's own connected provider accounts and do not grant access to the NOTQSHO owner account. The initial gateway exposes a limited set of Google/YouTube endpoints; it is not a universal API proxy.

See [docs/DEVELOPER_API.md](docs/DEVELOPER_API.md) for scopes, endpoints, security requirements, migration setup, and Google AI Studio server-side secret configuration. See [docs/ACCOUNT_TWO_STEP_VERIFICATION.md](docs/ACCOUNT_TWO_STEP_VERIFICATION.md) for mandatory authenticator enrollment, recovery codes, and production email configuration.

## Terminal commands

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

## Connected services: current scope

Only integrations explicitly configured and authorized by the user are usable. Source code or an environment-variable name does not mean an account is connected.

| Service | Implemented scope | Important limits |
| --- | --- | --- |
| Google / YouTube | Google OAuth identity; YouTube channel and video reads; supported video metadata and thumbnail updates; supported comment moderation with explicit confirmation | Google/YouTube scopes, API quotas, channel eligibility, and YouTube API restrictions apply. This is not full YouTube Studio control. |
| GitHub | GitHub account identity OAuth; scoped Developer API read of the connected user's GitHub profile; public repository search in the terminal | No repository contents, private-repository, or write access is exposed by the Developer API. |
| Chrome | Companion extension can summarize the active page using a locally configured Gemini key | Not a Chrome account integration or unrestricted browser automation. |
| Vercel | Hosting/deployment platform for the portal | No claim of full Vercel account control from the portal. |
| ChatGPT / OpenAI | Existing ChatGPT integration is intentionally left untouched | No consumer ChatGPT account session access is provided by this project. |

X, Meta, and Render are outside the current integration scope. Do not infer a working connection from legacy files or old UI remnants. Provider credentials belong in the provider dashboard and hosting secret settings; never put them in browser variables, Git, issue comments, or chat.

## Repository layout

```text
NOT3METQ/
├── official-portal/       # Vite + Express official portal
├── terminal-cli/          # NOT3METQ Terminal CLI package
├── terminal/              # Windows PowerShell installer
├── desktop-app/           # Windows desktop assistant source and workflows
├── desktop-integration/   # Desktop integration sources
├── membership-api/        # Related membership API files
├── web/                   # Related web portal files
└── .github/               # GitHub workflows and issue templates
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

The GitHub Actions workflow includes Windows CLI checks, packaging/provenance attestation, installer syntax validation, and portal tests/lint/build. Check the [public Actions page](https://github.com/yathgamingh-lang/NOT3METQ/actions) for the latest result before treating a commit as verified.

## Security

- Never commit API keys, Firebase service credentials, database URLs, activation codes, or user tokens.
- Gemini API keys are stored locally by the terminal and are not sent to the portal.
- Device credentials are stored hashed in the portal database; the raw credential is returned to the paired terminal once.
- OAuth access and refresh tokens are encrypted server-side.
- Revoking a device invalidates its credential. It does not grant or provide remote shell access.
- Publishing, deletion, and moderation actions must retain explicit user confirmation.
- The Windows installer is currently unsigned. Verify the source and inspect the script before running it.

Read [SECURITY.md](SECURITY.md) before reporting a vulnerability.

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), browse [open issues](https://github.com/yathgamingh-lang/NOT3METQ/issues), and look for the `good first issue` label. Bug reports and feature requests have dedicated templates.

## Ownership

**Product:** NOT3METQ  
**Organization:** NOTQSHO  
**Developer:** Yatharth Shrivastava
