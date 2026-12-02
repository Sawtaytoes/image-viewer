# Set up Image Viewer

[← Back to the README](../README.md)

Image Viewer is a desktop Electron application. It does not use Docker or run a server in
normal use.

## Install on Windows

Open [the latest GitHub release](https://github.com/Sawtaytoes/image-viewer/releases/latest)
and download the `Setup.exe` asset. Run it, then start Image Viewer from the Start menu.

The release also includes a Windows ZIP. Extract it to a stable directory and run
`ImageViewer.exe` when you want a portable copy without the Squirrel installer.

The packaged executable uses the one-word filename `ImageViewer.exe`. The displayed product
name is Image Viewer.

## Install on Linux

Download the package for your distribution and processor from the release: `amd64`/`x86_64`
for most PCs, `arm64`/`aarch64` for a Raspberry Pi or another ARM machine.

```sh
sudo apt install ./image-viewer_<version>_amd64.deb       # Debian, Ubuntu
sudo dnf install ./image-viewer-<version>-1.x86_64.rpm    # Fedora
```

Start Image Viewer from the application menu (under Graphics) or run `image-viewer`. The Linux
ZIP is the portable option: extract it and run `ImageViewer`.

## Install on macOS

Download the macOS ZIP for your Mac — `darwin-arm64` for Apple silicon, `darwin-x64` for
Intel — and drag `ImageViewer.app` into Applications.

The app is ad-hoc signed but not notarized, because the project has no Apple Developer
account. macOS therefore blocks the first launch and may say the app is damaged. Clear the
download quarantine once, then open it normally:

```sh
xattr -dr com.apple.quarantine /Applications/ImageViewer.app
```

## Updates

**Windows, installed with `Setup.exe`: Image Viewer updates itself.** A minute after it
starts, and every four hours while it stays open, it reads the list of releases from
GitHub. The start that `Setup.exe` makes right after an install waits ten minutes
instead, while the install finishes. When the newest release is newer,
Image Viewer downloads that release's `RELEASES` file and full package, checks the package's
size and SHA-1, and hands it to Windows' built-in Squirrel updater from a local folder.
Squirrel installs it in the background. The new version starts the next time you open
Image Viewer; nothing restarts while you are looking at pictures. Once an update is
installed, Image Viewer stops checking until it restarts.

The release list is up to three anonymous requests to `api.github.com`. The download is two
plain requests to the new release on `github.com`, for its `RELEASES` file and its package;
if that release's files are broken, Image Viewer tries the next-newest release the same
way. None of these requests carries an account, a cookie, an identifier, or the installed
version, and Squirrel itself makes no request. No other service
is involved. When several Image Viewer windows run, only one of them downloads.

**Everywhere else, updates are manual:** the Windows ZIP, Linux (install the newer `.deb` or
`.rpm`), and macOS (replace the app). macOS installs an update only into an app signed with
an Apple Developer ID, which Image Viewer is not; Electron has no updater on Linux; and
Squirrel can update only a copy its `Setup.exe` installed. A copy older than the first
release with the updater (2.17.0) needs a `Setup.exe` from 2.17.0 or later run once by hand.

## Choose the start directory

When no image or folder is supplied, Image Viewer opens the drive list: every drive letter on
Windows; on macOS and Linux, `/`, your home folder, and each mounted volume (`/Volumes/*` on
macOS; `/media/<user>/*`, `/run/media/<user>/*`, and `/mnt/*` on Linux). To open a particular
directory instead, set the `IMAGE_VIEWER_DEFAULT_DIRECTORY` user environment variable to an
absolute path before you launch the application.

Image Viewer can also receive a file or folder path from the operating system. It passes that
path to the isolated renderer through the preload bridge.

## Run from source

Requirements:

- Node.js 24 or later (`.nvmrc` pins the version the project develops on)
- pnpm 12.9.1 (`npm install --global --force --allow-scripts=pnpm pnpm@12.9.1`)
- the platform build tools required by Electron Forge when you create distributables:
  `dpkg` and `fakeroot` for the `.deb`, `rpm` for the `.rpm`, and `zip` for the Linux ZIP

Install and start the development application:

```sh
pnpm install
pnpm start
```

Copy [`.env.example`](../.env.example) to `.env` only when you need a development default
directory. Do not commit your local path or release credentials.

Use the invented filesystem for repeatable interface work:

```sh
IMAGE_VIEWER_FAKE_FS=1 pnpm start
```

### Dependency installation

`pnpm-workspace.yaml` keeps the physical, hoisted `node_modules` tree required by
Electron Forge. Dependency install scripts stay enabled; task pre/post hooks stay
disabled.

The pinned npm release-tool dependency bundles its own dependencies. The scoped
`.pnpmfile.cjs` hook and deletion-only npm patch remove that duplicate bundle so
npm resolves the locked, security-patched packages in `pnpm-lock.yaml`. npm's own
license and all active dependency licenses remain present. When upgrading npm,
regenerate that patch from the exact official tarball and verify the resolved
graph and `pnpm check:dependency-patches` before changing its version.

The pinned npm unbundle patch leaves empty vendor directories that Node ESM can mistake for installed packages. The install cleanup removes only empty directories inside the resolved npm 11.16.0 vendor tree; it preserves files, skips symlinks, and rejects other package versions or locations. The dependency-patch gate checks this scope before exercising the actual cache-policy module.

## Build packages

```sh
pnpm package
pnpm make
```

`package` creates an unpacked application. `make` creates the distributables supported by
Electron Forge for the current platform. Official releases build every platform through
GitHub Actions: the Squirrel installer and ZIP on Windows; the `.deb`, `.rpm`, and ZIP for
Linux x64 and arm64; and the ZIP for macOS arm64 and x64.

## Browser development harness

The browser harness runs the renderer without privileged Electron filesystem access:

```sh
pnpm dev:browser
```

Use it for renderer and routing work. Use Electron for final verification of file access,
window management, operating-system theme integration, and delete-to-trash behavior. The
details are in [the browser harness guide](2026-08-05-run-in-a-browser.md).

## Validate a change

```sh
pnpm test:run
pnpm typecheck
pnpm lint:biome
pnpm lint:eslint
pnpm build:renderer
```

Use `pnpm package` when a change affects the Electron main process, preload bridge,
or packaging configuration.
