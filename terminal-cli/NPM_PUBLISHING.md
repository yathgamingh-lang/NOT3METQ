# npm publishing

Package: `not3metq-terminal`  
Release version in this source: `0.4.4`

The repository workflow is `.github/workflows/npm-publish.yml`. It runs package syntax checks, automated tests, and `npm pack --dry-run` before publishing. It skips a version that is already present on npm and publishes with provenance.

## Authentication

Preferred: configure GitHub Actions as a trusted publisher for the existing npm package, matching:
- GitHub owner: `yathgamingh-lang`
- Repository: `NOT3METQ`
- Workflow file: `.github/workflows/npm-publish.yml`
- Environment: leave unset unless you deliberately configure one in the workflow.

For the first publication only, if the package does not yet exist and npm cannot establish a trusted publisher for it, add an npm automation token as the GitHub Actions repository secret `NPM_TOKEN`. Never put the token in source code, workflow YAML, issues, or chat. After the package exists, configure trusted publishing and remove the bootstrap token.

## Trigger

Run the **Publish NOT3METQ Terminal to npm** workflow manually from GitHub Actions, or push a tag named `not3metq-terminal-v0.4.4`. The workflow reads the version from `package.json`; do not change the tag to a different version without updating the package version and CLI/installer version tests together.
