# Windows desktop build

The Windows installer workflow is defined in
`.github/workflows/windows-desktop.yml`.

## Add the desktop source

The repository keeps the membership backend and website at the root. The
complete Tauri/Python desktop project is placed in `desktop-app/` so it does
not overwrite those existing services.

1. Extract `NOTEMETQ-final-source.zip`.
2. Open PowerShell in the extracted `OpenUltron-ultron-v1.1.0` folder.
3. Run `scripts/publish-to-not3metq.ps1`.
4. The script checks GitHub CLI authentication, clones the existing
   `yathgamingh-lang/NOT3METQ` repository, copies the desktop source into
   `desktop-app/`, and creates a source commit. It does not create a Release
   or upload an EXE.

Expected paths after publishing:

- `desktop-app/frontend/package.json`
- `desktop-app/frontend/package-lock.json`
- `desktop-app/frontend/src-tauri/Cargo.toml`
- `desktop-app/frontend/src-tauri/tauri.conf.json`

## Build

Pushing the desktop source to `main` automatically triggers the Windows build.
Check **Actions → Windows desktop build** for its progress. If no run appears,
choose **Run workflow** manually. The job installs Node.js 22.22, npm 11.19, and the
stable Rust toolchain, runs frontend tests/build, and packages the NSIS
installer.

The NSIS setup displays the product, organization, and developer details and
asks for confirmation before copying application files. The resulting
`NOTEMETQ-Windows-Installer` artifact contains `NOTEMETQ.exe` and is available
from the successful workflow run for 14 days. This workflow does not publish a GitHub
Release or upload an EXE to Releases.

## Local build

On Windows, install the current Visual Studio C++ Build Tools and WebView2
runtime, then run:

```powershell
cd desktop-app\frontend
npm install --global npm@11.19.0
npm ci
npm test -- --passWithNoTests
npm run build
npx tauri build --bundles nsis
```

The NSIS installer is produced under
`desktop-app/frontend/src-tauri/target/release/bundle/nsis/`.


## NOT3METQ C# desktop AI assistant

The supplied C# desktop source is kept separate from the existing membership
API, web flow, and Tauri integration. Upload the source ZIP as
`desktop-app/csharp-assistant/NOT3METQ-source.zip`.

The workflow is
`.github/workflows/windows-csharp-assistant.yml`. It extracts that ZIP,
builds the .NET 10 projects, downloads the small voice assets, runs
`scripts/package.ps1`, and uploads
`NOT3METQ-Setup-0.9.0.exe` as the
`NOT3METQ-CSharp-Assistant-Installer` artifact. It runs automatically after
the ZIP is pushed to `main`, or can be started manually from Actions.

The C# installer connects to the already deployed API at
`https://notemetq-membership-api.onrender.com` using the existing
`/v1/notemetq/` endpoints. It does not create a second Render service or
replace the Neon-backed membership database. Premium activation remains
server-side in Render's `NOTEMETQ_PREMIUM_ACTIVATION_CODE` environment
variable.
