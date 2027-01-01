# Contributing to NOT3METQ

Thanks for helping improve NOT3METQ. Contributions are welcome for documentation, bug fixes, accessibility, tests, and carefully scoped features.

## Before you start

1. Read the [README](README.md) and the relevant component documentation.
2. Search existing issues and pull requests so work is not duplicated.
3. For a substantial feature or architectural change, open an issue first and wait for maintainer feedback.
4. Never include API keys, OAuth secrets, Firebase service credentials, database URLs, activation codes, or personal tokens in commits, screenshots, issues, or pull requests.

## Development setup

- Windows 10/11 or a compatible development environment
- Node.js 20 or newer for the terminal and portal
- Git

Clone the repository:

```bash
git clone https://github.com/yathgamingh-lang/NOT3METQ.git
cd NOT3METQ
```

For the official portal:

```bash
cd official-portal
npm install
npm run dev
```

Some portal features require private environment configuration and a database. Do not copy real production secrets into local files that may be committed. Use provider test credentials and a local/test database.

For the terminal CLI:

```bash
cd terminal-cli
npm install
npm test
```

## Pull request workflow

1. Create a focused branch from `main`.
2. Make the smallest complete change that solves the issue.
3. Add or update tests and documentation where appropriate.
4. Run the checks relevant to the files you changed. For portal changes, run `npm run lint`, `npm test`, and `npm run build` from `official-portal` when your local environment is configured.
5. Open a pull request with a clear summary, motivation, screenshots for UI changes, test results, and any migration or environment-variable notes.
6. Never commit generated secrets, production data, or unrelated formatting changes.

## Security reports

Do not disclose exploitable vulnerabilities or secrets in public issues. Contact the repository maintainer privately through the GitHub profile and include only the minimum information needed to reproduce the issue safely.

## Good first issues

Look for issues labelled `good first issue`. These are intended for first-time contributors and should include a bounded task and acceptance criteria. If you are unsure where to begin, open a discussion or issue asking for a small documentation or accessibility task.

## Project principles

- Preserve user consent for account connections and write actions.
- Keep provider tokens and API keys server-side.
- Do not add hidden publishing, destructive, or remote-execution behavior.
- Document limitations accurately; do not claim provider capabilities that are not implemented.
- Keep changes compatible with the project's existing architecture unless a maintainer approves a redesign.
