# NOT3METQ Terminal (early release)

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
not3 status
not3 doctor
not3
```

Requires Node.js 20+. `not3 setup` stores the Gemini API key locally in `%APPDATA%\NOT3METQ\config.json`, with hidden terminal input and a current-user Windows ACL. Treat that file as a secret.

`not3 pair` creates a five-minute, single-use pairing code, opens the NOT3METQ Portal, and waits for the signed-in user to confirm the device. The polling secret stays local to the terminal and is never put in the browser URL. Pairing stores the linked Firebase UID locally; it does not yet create a privileged remote command session or sync the Gemini key to the portal.

Version 0.2.0 adds `not3 status`, `not3 doctor`, and `not3 update`. The allow-listed Windows diagnostics can be run with `not3 run <command>`: help, version, pwd, dir, date, ipconfig, systeminfo, hostname, whoami, tasklist, netstat, getmac, route, and nslookup. Each command requires the user to type `YES` before it runs. AI suggestions are never auto-executed. A 10,000-command catalogue, remote device session controls, and signed Windows installer are not implemented.