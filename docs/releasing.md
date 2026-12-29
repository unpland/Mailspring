# Releasing Mailspring Cyberpunk

A merge to `master` runs `.github/workflows/release-macos.yaml`. It builds the Apple Silicon app,
signs it with our own certificate and publishes a GitHub release. Installed copies check
`releases/latest/download/releases.json` every 30 minutes, download a new version in the background
and offer to install it.

- **Certificate.** Squirrel.Mac only installs an update whose signature matches the running app, so
  every release needs the same certificate. It is self-signed, with no Apple account. Losing it means
  installing the next version by hand once. The workflow reads it from the repository secrets
  `MAC_CERTIFICATE_P12` (base64) and `MAC_CERTIFICATE_PASSWORD`. Never commit it: this repository is
  public.
- **First install.** Builds signed ad hoc, which includes every `npm run build` without
  `MAC_SIGNING_IDENTITY`, can't update themselves. Install one release by hand; the following ones
  arrive by themselves.
- **Versions** are `<upstream version>-<workflow run number>`. The updater installs whatever version
  the feed names when it differs from the running one.
- **New sync engine.** When a merge from upstream changes the `mailsync` submodule,
  `scripts/check-engine-database-version.js` fails until `DATABASE_VERSION` in
  `app/src/browser/shared-profile.js` matches the engine.
