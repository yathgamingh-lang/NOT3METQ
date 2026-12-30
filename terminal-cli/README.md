# NOT3METQ Terminal (early release)

## Windows install

Open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal/install.ps1 | iex
```

Then open CMD and run:

```cmd
not3 setup
not3
```

Requires Node.js 20+. The Gemini key is stored locally in %APPDATA%\NOT3METQ\config.json. Treat this file as a secret.

Current early release: Gemini prompt interface and a small allow-listed set of read-only Windows commands. Firebase browser pairing, cloud device sessions, and a 10,000-command catalogue are not implemented yet. AI suggestions are never auto-executed.
