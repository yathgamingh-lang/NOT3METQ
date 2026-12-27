# Windows desktop build

The Windows installer workflow is `.github/workflows/windows-desktop.yml`.

It expects the full desktop source at `frontend/`, including `package.json`,
`package-lock.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`.
After this source is committed to the repository, run **Actions → Windows
desktop build → Run workflow**. The workflow uses Node.js 22.22, npm 11.19,
and stable Rust; it tests/builds the frontend and creates an NSIS installer.

The resulting `NOTEMETQ-Windows-Installer` artifact is retained for 14 days.
This workflow does not publish a GitHub Release or upload an EXE to Releases.

Local Windows build:

```powershell
cd frontend
npm install --global npm@11.19.0
npm ci
npm test -- --passWithNoTests
npm run build
npx tauri build --bundles nsis
```

The installer is written to `frontend/src-tauri/target/release/bundle/nsis/`.
