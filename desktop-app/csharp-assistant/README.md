# NOT3METQ C# assistant source package

Upload the modified source archive here with the exact filename:

`NOT3METQ-source.zip`

Then push to `main`. The repository workflow
`.github/workflows/windows-csharp-assistant.yml` extracts the ZIP, builds
the .NET 10 projects, downloads the small voice models, packages the setup EXE,
and uploads the artifact named `NOT3METQ-CSharp-Assistant-Installer`.

The ZIP must contain `Directory.Build.props` at its root. Do not put the
existing membership API or web app inside this folder; the C# installer
connects to the already deployed Neon-backed API.
