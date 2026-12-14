# The app updates itself, and the update runs from the next start

- **Status:** Accepted
- **Type:** Feature
- **Supersedes:** —
- **Superseded by:** [2026-12-13 — Title bar offers Restart to update with one-shot queue restore](2026-12-13-title-bar-offers-restart-to-update-with-queue-restore.md) (point 2 only)
- **Date:** 2026-11-28
- **Source:** Owner request, 2026-11-28.

## Decision

1. **A Windows copy installed by `Setup.exe` updates itself from the `v*` GitHub
   releases.** It uses the fleet's shared module, `startSelfUpdate` from
   `@charcuterie/server/electron`
   ([Charcuterie decision](https://github.com/Sawtaytoes/charcuterie/blob/master/docs/decisions/2026-11-28-desktop-apps-update-themselves-through-the-shared-electron-subpath.md)).
   CastKit's desktop app uses the same module. It checks a minute after start (ten
   minutes after the start `Setup.exe` makes right after an install) and every four hours. It reads
   the release list with up to three anonymous GitHub API requests, downloads the newest
   release's `RELEASES` file and full package itself, checks the package's hash, and
   hands it to Electron's built-in Squirrel updater from a local folder. Squirrel sends
   no request of its own, so no package name, version, or processor type leaves the
   computer.
2. **The new version runs from the next start.** Image Viewer never restarts itself
   for an update.
3. **macOS, Linux, and the Windows ZIP stay manual.** The module fetches nothing there.
4. **The release keeps uploading `RELEASES` and the full `.nupkg`.** Those are the two
   files the updater reads, and a release without `RELEASES` is skipped.

## What was rejected ("no, that's wrong")

- **Restarting into the update.** A person is looking at pictures; a restart would close
  their windows. Image Viewer is opened and closed often, so the next start comes soon.
- **`update-electron-app` and `update.electronjs.org`.** Every check would go through a
  third-party service. The telemetry rule says software sends nothing it does not need.
- **`electron-updater`.** It adds a dependency and needs its own metadata files.

## Context

The owner asked on 2026-11-28: *"Does CastKit not auto-update? I'd like it and
Image-Viewer to auto-update themselves when a new release comes out. ... The same code
would be shared in both."* Image Viewer had no updater, although its releases already
carried the `RELEASES` file and `.nupkg` Squirrel reads.

## Why

One module in Charcuterie means a fix to the update logic reaches both apps. Electron
already contains the Squirrel.Windows client, and the Forge installer already set the app
up for it, so the only new code is the release check.

## How to honor it

- Keep `RELEASES` and `*.nupkg` in `.releaserc.json`'s assets.
- Keep the release tags `v<version>`; the updater ignores any other prefix.
- Do not move the call out of `app.whenReady()`.

## Evidence

- Owner request, 2026-11-28.
- `gh release view v2.16.0` lists `RELEASES` and `image_viewer-2.16.0-full.nupkg`, and
  that `RELEASES` names that package.
- The end-to-end check, `.github/workflows/self-update-check.yml` run on a Windows
  runner from 2.17.0 to the next release, is pending until both releases exist. Its run
  is linked on the pull request that added this.
