<div align="center">

# NOT3METQ

<p align="center">
  <img src="docs/assets/not3metq-overview.svg" alt="NOT3METQ ecosystem overview: portal, Windows terminal, and scoped developer API" width="100%" />
</p>

<p align="center">
  <a href="https://not3metq-official-portal.vercel.app"><strong>Open live portal →</strong></a>
  · <a href="https://github.com/yathgamingh-lang/NOT3METQ/blob/main/CONTRIBUTING.md">Contribute</a>
  · <a href="https://github.com/yathgamingh-lang/NOT3METQ/issues">Report an issue</a>
</p>

### Official portal, NOT3METQ Terminal, and Windows assistant ecosystem.

**Organization: NOTQSHO · Developer: Yatharth Shrivastava**

[![Official Portal](https://img.shields.io/badge/Official-Portal-171923?style=for-the-badge)](https://not3metq-official-portal.vercel.app)
[![Terminal](https://img.shields.io/badge/Terminal-v0.4.5-D4AF37?style=for-the-badge)](https://www.npmjs.com/package/not3metq-terminal)
[![Source](https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github)](https://github.com/yathgamingh-lang/NOT3METQ)

[Official portal](https://not3metq-official-portal.vercel.app) · [npm package](https://www.npmjs.com/package/not3metq-terminal) · [Terminal source](https://github.com/yathgamingh-lang/NOT3METQ/tree/main/terminal-cli) · [GitHub Actions](https://github.com/yathgamingh-lang/NOT3METQ/actions)

</div>

---

## Product overview

NOT3METQ is the NOTQSHO software ecosystem maintained by **Yatharth Shrivastava**. This repository contains the official web portal, the NOT3METQ Terminal CLI, and the Windows desktop assistant source/workflows.

| Component | Purpose |
| --- | --- |
| Official portal | Account profile, membership information, announcements, developer information, release links, and terminal pairing |
| NOT3METQ Terminal v0.4.5 | Gemini-backed AI prompts, account pairing, connected-device management, and curated Windows diagnostics |
| Connected Devices | View linked terminals in the signed-in profile and revoke device credentials |
| Developer API | Create scoped per-user API keys for the currently exposed Google/YouTube gateway endpoints |
| Windows desktop assistant | Separate desktop source and build workflows under `desktop-app/` |

## Official portal

Open: https://not3metq-official-portal.vercel.app

The portal uses Firebase authentication and the configured server database for account-backed features. The signed-in Profile page includes a Connected Devices section for reviewing and revoking paired terminal credentials.


## Try it online

- **Live portal:** https://not3metq-official-portal.vercel.app
- **Source repository:** https://github.com/yathgamingh-lang/NOT3METQ
- **Terminal package:** https://www.npmjs.com/package/not3metq-terminal

The portal is the hosted entry point. Features that require a signed-in account, provider OAuth consent, or configured server credentials will ask for those prerequisites; the demo does not bypass authentication or grant access to another user's accounts.

## Quick start

To try the Windows terminal, install Node.js 20+, open CMD, and run:

```cmd
npm install -g not3metq-terminal@0.4.5
not3 setup
not3 status
not3
```

To explore the portal without installing anything, open the [live portal](https://not3metq-official-portal.vercel.app). To contribute code, follow [CONTRIBUTING.md](CONTRIBUTING.md).

## Developer API

The portal includes a scoped NOT3METQ Developer API key dashboard. Keys are tied to the creating user's own connected provider accounts and do not grant access to the NOTQSHO owner account. The initial gateway exposes a limited set of Google/YouTube endpoints; it is not a universal API proxy.

See the [Developer API guide](docs/DEVELOPER_API.md) for scopes, endpoints, security requirements, migration setup, and Google AI Studio server-side secret configuration.

## NOT3METQ Terminal

**Requirements:** Windows, Node.js 20 or newer, and a Google AI Studio API key for AI prompts.

Install from npm:

```cmd
npm install -g not3metq-terminal@0.4.5
```

Or install from PowerShell:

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

The Windows installer checks package identity, the expected release version, and JavaScript syntax before replacing the CLI files. It is not digitally signed and does not currently verify GitHub provenance attestations on the client.

## Account integrations: actual scope

The portal contains server-side OAuth scaffolding for Meta, X, and Google/YouTube. It stores OAuth tokens encrypted on the server and provides connection status, refresh where supported, and disconnect controls. A provider is not connected until its credentials are configured and a user completes the provider authorization flow.

| Service | Current capability | Not included |
| --- | --- | --- |
| Google / YouTube | Google OAuth identity and read-only YouTube channel lookup | Uploading videos, channel changes, or other write actions |
| Facebook / Meta | Meta OAuth profile lookup and attempted linked Instagram business-account lookup | Facebook Page publishing, Instagram publishing, messaging, or account management |
| Instagram | Linked-account lookup through Meta where permissions and account eligibility allow it | Publishing or messaging |
| X | OAuth profile lookup and refresh-token support | Posting or account management |
| GitHub | Public repository search in the terminal | GitHub account OAuth, private repository access, or repository writes |
| Chrome | No browser extension or Chrome account integration is included | Browser automation or Chrome profile access |
| ChatGPT / OpenAI | Not connected to a consumer ChatGPT account | OpenAI API integration is separate and is not currently configured |
| Google AI Studio | Gemini API usage through a user-provided API key in the terminal | Controlling the AI Studio website or its UI |

OAuth requires provider-owned app credentials, exact callback registration, any required provider review, and explicit account authorization. Keep credentials in the hosting provider's server-side environment settings; never add them to browser variables, Git, issue comments, or chat. Read [the integration setup guide](official-portal/docs/social-integrations.md) before enabling providers.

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
- OAuth access and refresh tokens are encrypted server-side; disconnect attempts provider-side revocation before removing the local encrypted record.
- Revoking a device invalidates its credential. This does not grant or provide remote shell access.
- The Windows installer is currently unsigned. Verify the source and inspect the script before running it.

## Contributing

Contributions are welcome. Start with the [contributor guide](CONTRIBUTING.md), browse [open issues](https://github.com/yathgamingh-lang/NOT3METQ/issues), and look for the `good first issue` label.

## Ownership

**Product:** NOT3METQ  
**Organization:** NOTQSHO  
**Developer:** Yatharth Shrivastava
