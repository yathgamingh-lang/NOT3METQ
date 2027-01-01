# NOT3METQ Terminal troubleshooting

This guide covers the published NOT3METQ Terminal CLI. Run commands in Windows PowerShell or Command Prompt unless noted otherwise.

## 1. Check Node.js and npm

The CLI requires Node.js 20 or newer.

```powershell
node --version
npm --version
```

If either command is not found, install or repair Node.js, open a new terminal window, and run both checks again.

## 2. Install or update the CLI

```powershell
npm install -g not3metq-terminal@latest
not3 version
```

If Windows reports that the command is not recognized, close and reopen the terminal so the updated PATH is loaded. Then check the global npm install location:

```powershell
npm config get prefix
npm list -g --depth=0
```

Do not paste npm tokens or account credentials into an issue.

## 3. Finish local setup

Run:

```powershell
not3 setup
not3 status
```

Setup asks for a Google Gemini API key and stores it in the user's local NOT3METQ configuration directory. The key is not needed for the public read-only commands such as `not3 tools` or `not3 domain`.

If setup rejects the key, check that it is a Gemini API key from Google AI Studio, with no leading/trailing spaces or line breaks. Do not share the key in screenshots, chat, issue reports, or source files.

## 4. Repair account pairing

Pairing is optional and links this terminal to the signed-in NOT3METQ Portal account. It does not enable remote shell execution.

```powershell
not3 pair
```

Approve the one-time pairing request only in your own signed-in portal account. Pairing codes expire after five minutes. If the request expires or is interrupted, run `not3 pair` again to create a fresh code.

To remove the local pairing, run:

```powershell
not3 unpair
```

Do not send pairing codes or device credentials to anyone.

## 5. Run diagnostics

```powershell
not3 doctor
not3 status
not3 commands
not3 tools
```

These commands help distinguish a local setup problem from an unavailable provider or portal service. The CLI's diagnostic catalogue is curated; arbitrary shell commands are not accepted by `not3 run`.

## 6. Report a problem safely

Before opening an issue:

1. Update the CLI and retry the command.
2. Include the operating system, Node.js version, CLI version, exact command, and a short description of the result.
3. Remove API keys, OAuth tokens, pairing codes, email addresses, database URLs, and other private values from logs and screenshots.
4. Check [SECURITY.md](../SECURITY.md) before reporting a possible security vulnerability.

Related documentation: [README](../README.md), [Security policy](../SECURITY.md), and [Contributing](../CONTRIBUTING.md).
