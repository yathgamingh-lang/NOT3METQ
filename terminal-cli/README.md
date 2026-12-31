# NOT3METQ Terminal v0.4.2

**Organization:** NOTQSHO  
**Developer:** Yatharth Shrivastava  
**Assistant identity:** NOT3METQ AI  

The terminal currently uses the Google Gemini API as its configured AI backend. NOT3METQ AI is the product identity; the underlying model/provider is not represented as the developer or organization.

## Windows install

Open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal/install.ps1 | iex
```

Open a **new CMD window**:

```cmd
not3 setup
not3 pair
not3 commands
not3 status
not3 doctor
not3
```

Requires Node.js 20+. `not3 setup` stores the Gemini API key locally in `%APPDATA%\NOT3METQ\config.json`, with hidden terminal input and a current-user Windows ACL. Treat that file as a secret.

`not3 pair` creates a five-minute, single-use pairing code, opens the NOT3METQ Portal, and waits for the signed-in user to confirm the device. The polling secret stays local to the terminal and is never put in the browser URL. Pairing stores the linked Firebase UID locally; it does not yet create a privileged remote command session or sync the Gemini key to the portal.

Version 0.4.2 adds `not3 ask <question>` for one-shot AI replies, `not3 unpair` to remove the locally saved portal link, and `not3 doctor --network` for a connectivity check. It also expands the discoverable safe Windows diagnostics catalogue with additional read-only checks for ports, routes, USB/Bluetooth devices, printers, installed apps, updates, runtimes, BIOS, motherboard, and power configuration. Run `not3 commands` to list it, or `not3 run <command>` to execute an allow-listed read-only diagnostic after typing `YES`. The catalogue includes system, process, network, disk, service, firewall, Defender, certificate, and startup summaries. It does not expose arbitrary shell execution or destructive system commands. AI suggestions are never auto-executed. Server-side device revocation, remote device sessions, and signed installer verification are not implemented yet. The catalogue is curated and is not advertised as 10,000 commands.

## Connected device security

`not3 pair` now registers the terminal as a connected device after approval and stores a device credential locally alongside the account link. The signed-in portal Profile page lists linked terminals and can revoke them. `not3 status` checks whether its device credential is still active when online. Revocation invalidates that credential; it does not enable remote shell access or remote control.
