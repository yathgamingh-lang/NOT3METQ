# NOT3METQ Terminal v0.4.5

**Organization:** NOTQSHO  
**Developer:** Yatharth Shrivastava  
**Assistant identity:** NOT3METQ AI

The terminal currently uses the Google Gemini API as its configured AI backend. NOT3METQ AI is the product identity; the underlying model/provider is not represented as the developer or organization.

## Windows install

Install the published npm package:

```cmd
npm install -g not3metq-terminal@0.4.5
```

Or use the reviewed PowerShell installer:

```powershell
irm https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal/install.ps1 | iex
```

Or run the guided PowerShell sequence from the repository root:

```powershell
.\terminal\quick-start.ps1
```

It checks the portal, pairs the terminal, configures the local key, and displays commands/tools/status. Pairing requires you to approve the code in your own signed-in portal.

Open a **new CMD window**:

```cmd
not3 domain
not3 pair
not3 setup
not3 commands
not3 tools
not3 status
not3 doctor
not3
```

Requires Node.js 20+. `not3 setup` stores the Gemini API key locally in `%APPDATA%\\NOT3METQ\\config.json`, with hidden terminal input and a current-user Windows ACL. Treat that file as a secret.

## Commands and diagnostics

`not3 domain` checks the official portal API and database readiness before pairing. `not3 ask <question>` sends a one-shot prompt to the configured Gemini API. NOT3METQ AI can call three read-only live tools: current city weather via Open-Meteo, public GitHub repository search, and Wikipedia article search. Run `not3 tools` to see this list. These terminal tools do not access private accounts or perform social posts. Google/GitHub OAuth and YouTube channel management are handled separately in the NOT3METQ Portal; they are not exposed as terminal commands. `not3 doctor --network` checks connectivity to the Google API host. The curated diagnostics catalogue includes read-only checks for ports, routes, USB/Bluetooth devices, printers, installed apps, updates, runtimes, BIOS, motherboard, power configuration, processes, disks, services, firewall, Defender, certificates, and startup summaries.

Run `not3 commands` to list the catalogue, or `not3 run <command>` to execute an allow-listed read-only diagnostic after typing `YES`. Arbitrary shell execution and destructive system commands are disabled. AI suggestions are never auto-executed. The catalogue is curated and is not advertised as 10,000 commands.

## Connected device pairing

`not3 pair` creates a five-minute, single-use pairing code, opens the NOT3METQ Portal, and waits for the signed-in user to approve the device. The polling secret stays local to the terminal and is never put in the browser URL. After approval, the terminal receives a device credential once and stores it locally alongside the linked Firebase UID. The Gemini API key is not synced to the portal. The terminal uses the Google AI Studio API key for Gemini model requests; it does not automate the AI Studio website or link a consumer ChatGPT account. No Chrome extension is included in this CLI package.

The signed-in portal Profile page lists connected terminals and can revoke their credentials. `not3 status` checks the device credential when online. `not3 unpair` attempts server-side credential revocation before clearing local pairing data; if the server cannot confirm revocation, local pairing data is retained so the user can retry. Revocation disables the paired device credential. Pairing does **not** provide remote shell execution, remote control, or a privileged remote command session.

## Security and release notes

The installer checks package identity, the expected version (0.4.5), and JavaScript syntax before replacing CLI files. It preserves existing local configuration and API-key data. The installer is not digitally signed and does not verify GitHub provenance attestations on the client.

The GitHub Actions CI workflow runs Windows CLI syntax/tests/smoke checks, package creation, PowerShell installer syntax validation, and portal tests/lint/build. The separate npm publishing workflow uses npm Trusted Publishing with GitHub OIDC and provenance; it can be run manually by the maintainer or triggered by a matching release tag. It skips a version that is already present on npm.