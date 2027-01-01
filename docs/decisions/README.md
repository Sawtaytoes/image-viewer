# docs/decisions — the locked-decisions paper trail

- [2026-12-28 — A folder shows before its dates are read](2026-12-28-a-folder-shows-before-its-dates-are-read.md)
- [2026-12-13 — Title bar offers Restart to update with one-shot queue restore](2026-12-13-title-bar-offers-restart-to-update-with-queue-restore.md)
- [2026-11-28 — The app updates itself, and the update runs from the next start](2026-11-28-the-app-updates-itself-and-the-update-runs-from-the-next-start.md)
- [2026-11-14 — Every lint rule is at the preset's level, and a tap surface is a real button](2026-11-14-every-lint-rule-is-at-the-preset-level-and-tap-surfaces-are-buttons.md)
- [2026-11-13 — Delete shows what it removes, with progress and a Stop button](2026-11-13-delete-shows-what-it-removes-with-progress-and-a-stop-button.md)
- [2026-10-17 — The app icon is the red photo stack](2026-10-17-the-app-icon-is-the-red-photo-stack.md)
- [2026-10-14 — Linux and macOS builds ship, and the Mac build is unsigned](2026-10-14-linux-and-macos-builds-ship-and-the-mac-build-is-unsigned.md)
- [2026-10-06 — pnpm replaces Yarn](2026-10-06-pnpm-replaces-yarn.md)

This directory is the **paper trail of decisions the owner does not want re-litigated.** Each file
records one decision: the rule, what was *rejected* ("no, that's wrong"), why, and how to honor it.
The point is to stop agents (and future-us) from quietly reverting things that were already settled.

## Rules for working with this directory

1. **Treat every file here as LOCKED.** Do not reverse a decision in code unless the owner explicitly
   says so. "It looks like a bug / dead code / a magic number" is exactly the trap these files exist to
   prevent — read the file before "cleaning up" the thing it describes.
2. **To change a locked decision:** add a *new* dated file that supersedes the old one, set the old
   file's `Status:` to `Superseded by <new file>`, and link them. Decisions are append-only history,
   not edited-in-place. (See the 2020/2026 fonts pair for an example.)
3. **To add a decision:** copy [`TEMPLATE.md`](TEMPLATE.md) to
   `docs/decisions/<YYYY-MM-DD>-<kebab-slug>.md`, dated to when the decision was *made* (a chat, a
   commit, a PR), not when you wrote the file.
4. Keep [`AGENTS.md`](../../AGENTS.md) slim — it links here for the "why."

## A note on scope

`image-viewer` is its own repository (first commit 2020-10-28) and has always been this Electron image
browser — it was never renamed from another project. Everything here documents **Image Viewer only**.
The `2026-05-*` entries are general working preferences (how the owner likes any project run, confirmed
to apply here); everything else is sourced from Image Viewer's own chats, commits, and docs.

## Index (chronological)

### 2020 — original codebase (still in force)

- [2020-10-29 — Natural string sort](2020-10-29-natural-string-sort.md)
- [2020-11-19 — List virtualization in the file browser](2020-11-19-list-virtualization.md)
- [2020-11-25 — Render images as `<img>`, not `<canvas>`](2020-11-25-render-images-as-img-not-canvas.md)
- [2020-11-26 — Keep `[CTRL][R]` refresh](2020-11-26-keep-ctrl-r-refresh.md)
- [2020-11-27 — Reverted to Google Fonts CDN (stopgap, superseded)](2020-11-27-use-google-fonts-not-bundled.md)
- [2020-11-28 — Delete to Recycle Bin via Electron shell](2020-11-28-delete-to-recycle-bin-via-electron-shell.md)
- [2020-12-02 — Single-instance launch](2020-12-02-single-instance-launch.md)

### 2026-05 — general working preferences (apply to Image Viewer too)

- [2026-05-07 — Branch for non-trivial work](2026-05-07-branch-for-non-trivial-work.md)
- [2026-05-07 — Commit and push as you go](2026-05-07-commit-and-push-as-you-go.md)
- [2026-05-07 — Minimize runtime dependencies](2026-05-07-minimize-runtime-dependencies.md)
- [2026-05-08 — Use yarn, never npm](2026-05-08-use-yarn-never-npm.md)
- [2026-05-10 — No snapshot or screenshot tests](2026-05-10-no-snapshot-or-screenshot-tests.md)
- [2026-05-12 — Tests match the change scope](2026-05-12-tests-match-the-change-scope.md)

### 2026-06-02 — Phase 1 modernization (migrated from the old `docs/research/` ADRs)

- [2026-06-02 — Build toolchain: Electron Forge + Vite](2026-06-02-build-toolchain-electron-forge-vite.md)
- [2026-06-02 — Electron security: contextIsolation + preload](2026-06-02-electron-security-contextisolation-preload.md)
- [2026-06-02 — Linting: Biome + minimal ESLint](2026-06-02-linting-biome-plus-minimal-eslint.md)
- [2026-06-02 — TypeScript: tooling now, convert later](2026-06-02-typescript-tooling-now-convert-later.md)
- [2026-06-02 — Inline SVG icons, drop MUI](2026-06-02-inline-svg-icons-drop-mui.md)
- [2026-06-02 — Drive enumeration without `wmic`](2026-06-02-drive-enumeration-no-wmic.md)
- [2026-06-02 — JSX files use the `.jsx` extension](2026-06-02-jsx-files-use-jsx-extension.md)
- [2026-06-02 — Yarn 4 with `nodeLinker: node-modules`](2026-06-02-yarn4-nodelinker-node-modules.md)
- [2026-06-02 — GitHub master reconciliation](2026-06-02-github-master-reconciliation.md)
- [2026-06-02 — Zoom factor 0.75 in preload](2026-06-02-zoom-factor-075-in-preload.md)
- [2026-06-02 — LF line endings](2026-06-02-lf-line-endings.md)

### 2026-06-03 — touch UX + image pipeline

- [2026-06-03 — Touch-first is the whole point](2026-06-03-touch-first-is-the-whole-point.md)
- [2026-06-03 — UI needs visible feedback](2026-06-03-ui-needs-visible-feedback.md)
- [2026-06-03 — Startup speed is top priority](2026-06-03-startup-speed-is-top-priority.md)
- [2026-06-03 — Delete needs confirmation + guards the stray Delete key](2026-06-03-delete-needs-confirmation-and-guards-stray-delete-key.md)
- [2026-06-03 — Configurable default start directory](2026-06-03-configurable-default-start-directory.md)
- [2026-06-03 — No custom protocol; read image bytes in preload](2026-06-03-no-custom-protocol-read-image-bytes-in-preload.md)
- [2026-06-03 — Fit images from intrinsic size](2026-06-03-fit-images-from-intrinsic-size.md)
- [2026-06-03 — Refcount and free image blobs](2026-06-03-refcount-and-free-image-blobs.md)
- [2026-06-03 — TypeScript conversion uses real types](2026-06-03-typescript-conversion-uses-real-types.md)
- [2026-06-03 — SSH is only for Gitea; push GitHub over HTTPS](2026-06-03-ssh-is-only-for-gitea-push-github-over-https.md)
- [2026-06-03 — Keep the docs paper trail](2026-06-03-keep-the-docs-paper-trail.md)

### 2026-06-04 — folder queue + side-by-side (v2.0.0)

- [2026-06-04 — Up-arrow navigates up, not the dropdown](2026-06-04-up-arrow-navigates-up-not-dropdown.md)
- [2026-06-04 — Context menu is press-and-hold](2026-06-04-context-menu-is-press-and-hold.md)
- [2026-06-04 — Gallery and folder picker stay in the pane](2026-06-04-gallery-and-folder-picker-stay-in-the-pane.md)
- [2026-06-04 — Sort persists per folder; images and folders separate](2026-06-04-sort-persists-per-folder-images-and-folders-separate.md)
- [2026-06-04 — Thumbnails keep full size in multi-panel](2026-06-04-thumbnails-keep-full-size-in-multi-panel.md)
- [2026-06-04 — Multi-folder queue + side-by-side are core](2026-06-04-multi-folder-queue-and-side-by-side-are-core.md)
- [2026-06-04 — Chrome reveal is gated, not plain hover](2026-06-04-chrome-reveal-is-gated-not-plain-hover.md)
- [2026-06-04 — Don't cancel in-flight downloads on hide](2026-06-04-dont-cancel-in-flight-downloads-on-hide.md)
- [2026-06-04 — No text selection in the viewer](2026-06-04-no-text-selection-in-the-viewer.md)
- [2026-06-04 — Fake fixtures are color-coded per folder](2026-06-04-fake-fixtures-are-color-coded-per-folder.md)
- [2026-06-04 — Windows release runs on GitHub only](2026-06-04-windows-release-runs-on-github-only.md)

### 2026-06-18 → 06-30 — recent refinements

- [2026-06-18 — Quick clicks register; debounce the hold spinner](2026-06-18-quick-clicks-register-debounce-the-hold-spinner.md)
- [2026-06-18 — Unchecking the last selection cancels multi-select](2026-06-18-unchecking-the-last-selection-cancels-multiselect.md)
- [2026-06-20 — Package as one word: `ImageViewer`](2026-06-20-package-as-one-word-imageviewer.md)
- [2026-06-20 — App font is Source Sans Pro everywhere](2026-06-20-app-font-is-source-sans-pro-everywhere.md)
- [2026-06-20 — Mouse wheel changes the image under the cursor](2026-06-20-mouse-wheel-changes-the-image-under-the-cursor.md)
- [2026-06-20 — Queue shows what's open in other views](2026-06-20-queue-shows-what-is-open-in-other-views.md)
- [2026-06-30 — Center-click in multi-view opens the modal](2026-06-30-center-click-in-multiview-opens-the-modal.md)
- [2026-06-30 — Queue is summonable by touch](2026-06-30-queue-is-summonable-by-touch.md)
- [2026-06-30 — Multi-view has delete + selection affordances](2026-06-30-multiview-has-delete-and-selection-affordances.md)
- [2026-06-30 — Self-host the fonts locally](2026-06-30-self-host-fonts-locally.md)

### 2026-07-31 — Charcuterie M6c: TypeScript + Tailwind

- [2026-07-31 — The renderer is TypeScript; `allowJs` is off](2026-07-31-the-renderer-is-typescript.md)
- [2026-07-31 — Styling is Tailwind v4 on `@charcuterie/tokens`, not Emotion](2026-07-31-styling-is-tailwind-on-charcuterie-tokens.md)
- [2026-07-31 — The selection blue becomes the `accent` intent, and its hue changes](2026-07-31-selection-blue-becomes-the-accent-intent.md) ← **the one visible change; wants the owner's eye**

### 2026-08-02 — Charcuterie M6c phase 2: the components arrive

- [2026-08-02 — Three work-order sites keep their own component](2026-08-02-three-work-order-sites-keep-their-own-component.md) ← **read before "finishing" the migration**
- [2026-08-02 — The display picker is an anchored menu, not a centred sheet](2026-08-02-the-display-picker-is-an-anchored-menu.md)

### 2026-08-03 — Charcuterie 1.1.0: follow the OS scheme

- [2026-08-03 — Follow the OS colour scheme via Electron `nativeTheme`, not `matchMedia`](2026-08-03-follow-the-os-scheme-via-electron-nativetheme.md) ← **the default is now `system`, not always-dark**

### 2026-08-03 — Fullscreen bug fix

- [2026-08-03 — In fullscreen the viewer has ONE top bar, not two](2026-08-03-fullscreen-viewer-has-one-top-bar.md) ← **no covering hit-strip; the title bar stands down for the viewer chrome**

### 2026-08-05 — Dev-server gotcha + toolchain

- [2026-08-05 — No literal `<head>`/`<body>` tags inside index.html comments](2026-08-05-no-structural-tag-literals-in-index-html-comments.md) ← **Vite injects the HMR preamble at the first `<head>` — a commented one blanks the dev window**
- [2026-08-05 — electron-forge is on a Vite 8 alpha; move to stable when it ships](2026-08-05-electron-forge-on-vite8-alpha-move-to-stable-when-available.md) ← **standing follow-up: bump `@electron-forge/*` off `8.0.0-alpha.10` every time we work here**

### 2026-08-08 — Escape / fullscreen

- [2026-08-08 — Escape exits fullscreen before closing the viewer](2026-08-08-escape-exits-fullscreen-before-closing-viewer.md) ← **Esc peels layers: menu/gallery → fullscreen → clear columns**

### 2026-08-08 — Rulesets vs Release (personal GitHub)

- [2026-08-08 — On personal GitHub, release bots and “green CI before merge” cannot both be hard gates](2026-08-08-personal-github-rulesets-cannot-gate-and-release.md) ← **Master ruleset = linear history only; org move is the durable path, deferred**

### 2026-08-11 — Action creators

- [2026-08-11 — An action creator's `toString` is an OWN property; `complexity/useArrowFunction` is back on](2026-08-11-action-creator-tostring-is-an-own-property-not-prototype.md) ← **partly supersedes the 2026-06-02 lint decision: `.prototype.toString` never affected `String(fn)`, so the `function` expressions were guarding a no-op**

### 2026-08-16 — Routing

- [2026-08-16 — Router everywhere, history per origin](2026-08-16-router-everywhere-history-per-origin.md)
  — the renderer routes with react-router like the rest of the fleet, but picks its
  history from `location.protocol`: `BrowserRouter` over http (browser mode), a hash
  history under Electron's `file://`, where there is no server to answer a path and no
  file behind it either. Same route table and same `<Link>`s either way; only
  `src/routing/AppRouter.tsx` knows. Rejected: `BrowserRouter` everywhere — it fails
  *silently* under `file://` rather than at mount.

### 2026-09-19 — touch selection

- [2026-09-19 — Touch selection preserves the scroll position](2026-09-19-touch-selection-preserves-scroll-position.md)

### 2026-09-25 — Visual regression

- [2026-09-25 — VRT shoots the browser build over the fake filesystem](2026-09-25-vrt-shoots-the-browser-build-over-the-fake-filesystem.md) ← **no Storybook here: `scripts/vrtCapture.mjs` shoots 7 scenes x Wide/Narrow x light/dark into the shared `vrt` job**

### 2026-09-28 — Saved queue

- [2026-09-28 — A saved queue keeps reading positions and columns](2026-09-28-a-saved-queue-keeps-reading-positions-and-columns.md) ← **"Save for later" stores every queued folder's last image and the window's columns; "Load queue" brings all of it back. Read slots through `src/savedQueue.ts`, which still accepts the old bare array**

### 2026-10-14 — Linux and macOS

- [2026-10-14 — Linux and macOS builds ship, and the Mac build is unsigned](2026-10-14-linux-and-macos-builds-ship-and-the-mac-build-is-unsigned.md) ← **every release adds `.deb`, `.rpm` and ZIP for Linux x64/arm64 and ZIPs for macOS arm64/x64; the home screen lists `/`, home and mounted volumes off Windows (`src/driveRoots.ts`), and the title bar's window-button gutter moves to the left on macOS**

### 2026-11-13 — Delete feedback

- [2026-11-13 — Delete shows what it removes, with progress and a Stop button](2026-11-13-delete-shows-what-it-removes-with-progress-and-a-stop-button.md) ← **the permanent fallback stays, with no second question; the confirmation names each item with counts and size, the delete shows progress and a Stop button, and the report says how each item went**

### 2026-11-13 — Main-process work

- [2026-11-13 — HEIC decodes in a utility process, never in main](2026-11-13-heic-decodes-in-a-utility-process.md) ← **`heic-convert` runs in `heicDecodeWorker.ts`, a `utilityProcess`; main queues one decode at a time, shares duplicate requests, caches by path and modification time, and drops or stops a decode no window still waits for**
- [2026-11-13 — Main and preload are TypeScript, so every file under `src/` is](2026-11-13-main-and-preload-are-typescript.md) ← **`main.ts` and `preload.ts` are type-checked, the bridge is typed as `Window["api"]` from `windowApi.d.ts`, and the file-system IPC handlers have unit tests**

### 2026-11-14 — Live folders

- [Open folders update in place](2026-11-14-open-folders-update-in-place.md).

### 2026-12-28 — Opening a folder

- [A folder shows before its dates are read](2026-12-28-a-folder-shows-before-its-dates-are-read.md) ← **names show first, dates, thumbnails, and counts follow, and a closed folder's reads stop**
- [A queue saved while a folder sorts keeps the image](2026-12-28-a-queue-saved-while-a-folder-sorts-keeps-the-image.md) ← **a column waiting for its folder's list is saved with its image path, and its unsorted index never becomes the folder's resume point**

### 2027-01-01 — Sort order

- [Folders sort by most files, after they show](2027-01-01-folders-sort-by-most-files-after-they-show.md) ← **"Most files" orders folders by the count on each tile; they show by name until every folder is counted, then sort once**

### 2027-01-01 — Updates

- [Every copy offers the update, and returns to its folder](2027-01-01-every-copy-offers-the-update-and-returns-to-its-folder.md) ← **a copy that did not download the update gets no Electron event, so `watchSelfUpdate` reads the state; its restart goes through `Update.exe`**

### 2027-01-01 — Delete in the background

- [A delete runs in the background](2027-01-01-a-delete-runs-in-the-background.md) ← **only the question holds the app; the title bar shows progress and Stop, and `requestDelete`'s promise must never move the user**
