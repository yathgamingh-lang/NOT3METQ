# Windows desktop build

The Windows installer workflow is defined in
`.github/workflows/windows-desktop.yml`.

## Required source layout

The workflow expects the complete desktop project to be committed at:

- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/src-tauri/Cargo.toml`
- `frontend/src-tauri/tauri.conf.json`

The updated desktop source archive is maintained separately until it is added to
this repository. The repository currently contains the membership API, web
membership flow, and desktop integration component; it does not yet contain the
full Tauri/Python desktop application. The workflow deliberately fails with a
clear message while those files are absent.

## Build

After the desktop source is committed, open **Actions → Windows desktop build**
and choose **Run workflow**. The job installs Node.js 22.22, npm 11.19, and the
stable Rust toolchain, runs the frontend tests/build, and packages the NSIS
installer.

The resulting `NOTEMETQ-Windows-Installer` artifact is available from the
successful workflow run for 14 days. This workflow does not publish a GitHub
Release or upload an EXE to Releases.

## Local build

On Windows, install the current Visual Studio C++ Build Tools and WebView2
runtime, then run:

```powershell
cd frontend
npm install --global npm@11.19.0
npm ci
npm test -- --passWithNoTests
npm run build
npx tauri build --bundles nsis
```

The NSIS installer is produced under
`frontend/src-tauri/target/release/bundle/nsis/`.
