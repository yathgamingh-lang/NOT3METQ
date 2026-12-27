# Desktop membership integration

This is the reusable React membership screen for the NOTEMETQ desktop client. It calls the deployed membership API and supports FREE/PREMIUM selection, photo/signature file input, Authority Card creation, local QR rendering, and printing.

## Integration
1. Copy `NotemetqMembership.tsx` into the desktop React source tree.
2. Add `qrcode.react` to the desktop frontend dependencies.
3. Mount the component in the startup/setup route before the normal application shell.
4. Implement `getMemberToken` and `saveMemberToken` with the desktop app's OS-backed secure credential store (do not use a plain text config file).
5. Wire `onContinueToZip` to the existing ZIP/project workflow.

The component is intentionally not wired into an unknown desktop route or native Rust setup flow; doing so without the actual desktop source tree could break existing app behavior.
