# AGENTS.md

## Prefer MCP, APIs, and CLIs over computer use

For service access and routine reads or writes, prefer an available MCP tool, a
supported HTTP API, or the service's CLI over browser or desktop interaction.
Check the project's runbooks, existing tools, and documented endpoints first.
The presence of browser tools is not a reason to choose computer use. A missing
MCP tool or browser login does not prove that an API or CLI is unavailable.

Use computer interaction when the task needs a visual check, a browser test, a
UI-only operation, or authentication that the available programmatic routes
cannot perform. Keep that interaction narrow, then return to MCP/API/CLI calls
for the rest. If no documented route exists, check the app's existing HTTP
requests before assuming repeated clicks are necessary; do not bypass access
controls. State the specific limitation when computer use is required.

This preference does not grant new access, widen credentials or permissions,
replace a more specific service route, or remove required visual verification.

Slim guide for working in this repo without breaking it. Deeper rationale lives in
[`docs/`](docs/) (locked decisions in [`docs/decisions/`](docs/decisions/), the runbook in
[`docs/upgrade-plan.md`](docs/upgrade-plan.md), the wishlist in [`docs/roadmap.md`](docs/roadmap.md)).

> **Before you "fix", "clean up", or revert anything that looks odd, check
> [`docs/decisions/`](docs/decisions/).** It is the paper trail of settled decisions and the things
> the owner explicitly rejected ("no, that's wrong"). Every entry is **locked** — if a change really
> needs to reverse one, add a new dated file that supersedes it ([`TEMPLATE.md`](docs/decisions/TEMPLATE.md));
> do not quietly undo it. A few that bite most often: images load via `window.api.readImageData`, **not**
> a custom protocol; render with `<img>`, **not** `<canvas>`; the packaged app is one word `ImageViewer`;
> fonts are self-hosted locally, **not** the Google CDN.

## What this is

A touch-friendly **Electron** image browser (used on a Surface tablet). Renderer is **React 19 +
TypeScript**, styled with **Tailwind v4 on `@charcuterie/tokens`**, state via **RxJS** + a small
custom redux-observable. Built with **Electron Forge 7 + the Vite plugin**. Package manager is
**pnpm 12.9.1**.

**There is no Emotion.** It was removed in M6c (2026-07-31) so the app could consume
`@charcuterie/ui`, the fleet's shared component library. If you are about to write a `css` prop,
read [`docs/typescript-and-tailwind-conventions.md`](docs/typescript-and-tailwind-conventions.md)
first — it is the specification for renderer code and it has the hex→token map.

## Commands

```bash
npm install --global --force --allow-scripts=pnpm pnpm@12.9.1 # bootstrap the pinned package manager
pnpm                     # install
pnpm start               # dev (electron-forge start; Vite HMR)
pnpm test                # vitest (watch)   |  pnpm test:run for one-shot
pnpm test:e2e            # Playwright browser smoke, every route in four windows
pnpm typecheck           # tsc --noEmit — covers all of src/ now, not just the configs
pnpm lint                # biome check --write  +  eslint . --fix; a warning fails both
pnpm lint:biome          # check mode, as CI runs it (--error-on-warnings)
pnpm lint:eslint         # check mode, as CI runs it (--max-warnings 0)
pnpm build:renderer      # vite build of the renderer alone — the gate that can see Tailwind
pnpm package             # build main/preload/renderer + package the app (no installer)
pnpm make                # build + Windows Squirrel installer (and zip/deb/rpm)
```

`pnpm build:renderer` matters more than it looks. jsdom does not compute styles from a
stylesheet, so **no test can tell a real utility from a class name Tailwind never generated** —
a `className` assertion passes either way. The Vite build runs the real Tailwind pass and is
the only gate that can.

Bootstrap the pinned pnpm with `npm install --global --force --allow-scripts=pnpm pnpm@12.9.1`; dependency and task commands use pnpm. Corepack is not required.

## Running the app in the sandbox — you can, so do

**Never write "there is no GUI in this sandbox."** It is false, it has been written in this
repo's docs before, and the fleet rule forbids it. Any change with a visual result gets run and
screenshotted *in the state that changed* — an open menu with focus on an item, a tooltip opened
by keyboard, a dialog with its backdrop. A default render proves nothing.

**Do not use the dev server.** `MAIN_WINDOW_VITE_DEV_SERVER_URL` is baked into
`.vite/build/main.js`, and a stale build carries whatever port the last agent used — one session
loaded a *different app* from another agent's `:5173`. Build for `file://` instead, which is
`main.js`'s `loadFile` branch:

```bash
# renderer → the path main.js looks for, with relative asset URLs
pnpm vite build --config vite.renderer.config.ts \
  --outDir .vite/renderer/main_window --base ./ --emptyOutDir

# main + preload + the HEIC worker (src/heicDecoding/heicDecodeWorker.ts →
# .vite/build/heicDecodeWorker.js) → cjs lib build, electron + node builtins
# external, and define MAIN_WINDOW_VITE_DEV_SERVER_URL=undefined +
# MAIN_WINDOW_VITE_NAME='"main_window"'. Or run `pnpm package` and launch
# out/ImageViewer-linux-x64/ImageViewer, which builds all three the real way.

IMAGE_VIEWER_FAKE_FS=1 xvfb-run -n 71 -s "-screen 0 1600x1000x24" \
  ./node_modules/.bin/electron . \
  --remote-debugging-port=9333 --user-data-dir=/tmp/iv-userdata --no-sandbox
```

Then drive it with Playwright over CDP — `chromium.connectOverCDP("http://127.0.0.1:9333")` and
pick the page whose URL contains `main_window` (a DevTools page is also listed). `playwright-core`
is a devDependency now (the browser smoke below brought it in), so import this repo's own copy.

Two things that will waste your time if you don't know them: **`window.api` is frozen** by
`contextBridge`, so you cannot stub the preload bridge from the renderer to simulate slow disk or
errors; and the fake FS resolves reads within the same tick, so any "loading" state is unreachable
without a delay knob in `src/fakeFileSystem.ts`. Screenshots go in `__screenshots__/` (gitignored).

## The one rule that matters: the renderer has no Node access

`contextIsolation` is **on**, `nodeIntegration` is **off**. The renderer (everything in
`src/components/**`) **must NEVER** `import` from `electron`, `fs`, `path`, `os`, `child_process`, or
read `process`. All of that goes through the preload bridge, exposed as **`window.api`**
(see [`src/preload.ts`](src/preload.ts)).

`window.api` surface:

| Member | Purpose |
| --- | --- |
| `cliFilePath` | file/folder the window was launched with (from `--filePath=` additionalArguments) |
| `getDriveRoots()` | `["C:\\", "D:\\", …]` on Windows; `["/", home, …mounted volumes]` on macOS/Linux (sync IPC) |
| `platform` | `process.platform` (`"browser"` in the browser build) — the title bar reads it to clear macOS's left-side window buttons |
| `statPath(p)` | `{ exists, isFile, isDirectory }` (sync) |
| `readDirectory(dir)` | `Promise<[{ fileName, filePath, isDirectory, isFile }]>` |
| `watchDirectory(dir, onChange)` | `fs.watch` on a folder's direct entries, settled per burst; returns an unsubscribe. The galleries and open image panes reconcile in place (`useFolderListing(path, { isWatchingForChanges: true })`), with polling for missed events; panes preserve the current image path |
| `readImageData(filePath, onProgress?, requestId?)` | `Promise<{ data: ArrayBuffer, mimeType }>` — image bytes for the renderer Blob |
| `cancelReadImageData(requestId)` | stops that read because no view holds its image any more (its folder or pane closed; scrolling out of view does not cancel, per the 2026-06-04 decision); it rejects with an `AbortError`, and main drops a HEIC decode nobody else waits for |
| `deleteFilePath({ filePath, isDirectory })` | `Promise<boolean>` — trash, then permanent-delete fallback |
| `deleteItems.{summarize,start,stop}` | the app's delete: `summarize(targets)` counts files, folders and bytes for the confirmation (bounded, so a huge folder says "at least"); `start({ jobId, targets }, onProgress)` runs it with progress and resolves to how each item went; `stop(jobId)` halts what remains. Every delete button goes through `DeleteItemsProvider`'s `requestDelete`, which runs it in the background, with its progress in the title bar ([decision](docs/decisions/2027-01-01-a-delete-runs-in-the-background.md)) |
| `createNewWindow({ filePath })` | open another window |
| `colorScheme.get()` | `"light" \| "dark"` — the OS scheme from main's `nativeTheme` (sync); the seam Charcuterie's colour-scheme resolver reads instead of `matchMedia` |
| `colorScheme.onChanged(cb)` | subscribe to OS light/dark flips (main's `nativeTheme` `updated`); returns an unsubscribe |
| `queue.save(layout)` / `queue.load()` | the saved-queue slot: save takes the window's columns + last-viewed images (main adds its own folder list); load returns the whole slot or null and seeds the resume store. Old bare-array slots still load via `src/savedQueue.ts` ([decision](docs/decisions/2026-09-28-a-saved-queue-keeps-reading-positions-and-columns.md)) |
| `path.{dirname,basename,join,resolve,extname,sep}` | path helpers |

To add a privileged capability: declare it in `src/windowApi.d.ts`, add it to `src/preload.ts`
(and an `ipcMain` handler in `src/main.ts` if it needs the main process), then call `window.api.*`
from the renderer. Keep
everything crossing `contextBridge` **plain/serializable** (map `Dirent`/`Stats` to plain objects).

## Main process invariants (`src/main.ts`)

- **IPC channels:** `get-windows-drives` (sync), `createNewWindow` (send), `deleteFilePath` (invoke),
  `delete:summarize` + `delete:start` (invoke), `delete:stop` (send) + `delete:progress` (to the
  window, with the job id), `get-native-theme` (sync) + `native-theme-updated` (broadcast) for the
  OS colour scheme.
  Don't rename without updating preload + renderer.
- **OS colour scheme** is read from `nativeTheme` here and bridged as `window.api.colorScheme` — the
  renderer has no reliable `matchMedia` for the OS. `nativeTheme.themeSource` stays `"system"` (read,
  never override). See [`docs/decisions/2026-08-03-follow-the-os-scheme-via-electron-nativetheme.md`](docs/decisions/2026-08-03-follow-the-os-scheme-via-electron-nativetheme.md).
- **Delete** = `shell.trashItem` → on failure, a permanent delete, one entry at a time, so it can
  report progress and stop (`src/deleting/deleteItems.ts`). The permanent fallback is intentional
  and asks no second question. (`moveItemToTrash` was removed in Electron 13.) Keep delete going to
  the Recycle Bin first. See
  [`delete-shows-what-it-removes-with-progress-and-a-stop-button`](docs/decisions/2026-11-13-delete-shows-what-it-removes-with-progress-and-a-stop-button.md)
  and [`a-delete-runs-in-the-background`](docs/decisions/2027-01-01-a-delete-runs-in-the-background.md).
- **HEIC/HEIF decode in a utility process, never in main** (`src/heicDecoding/`). `readHeicAsJpeg`
  (invoke) queues one decode at a time in `heicDecodeWorker.ts`, shares duplicate requests, and
  caches by path and modification time; `readHeicAsJpeg:cancel` (send) drops a decode no window
  still waits for, and stops a running one by ending the worker. Do not import `heic-convert`
  into main. See [`heic-decodes-in-a-utility-process`](docs/decisions/2026-11-13-heic-decodes-in-a-utility-process.md).
- **Image bytes** are read off disk in preload via `window.api.readImageData(filePath)` (returns
  `{ data: ArrayBuffer, mimeType }`) and turned into a `Blob` in
  ([`createFileDownloadObservable.ts`](src/components/imageLoader/createFileDownloadObservable.ts)).
  There is **no custom protocol** — the old `safe-file-protocol://` scheme (`protocol.handle` +
  `net.fetch` + XHR) was removed because it was fragile on Windows paths; see
  [`docs/workers/fix-image-loading.md`](docs/workers/fix-image-loading.md).
- **Drive list** comes from probing `A:`–`Z:` with `fs.existsSync` (NOT `wmic`, which is gone on
  Win11 — see [`drive-enumeration-no-wmic`](docs/decisions/2026-06-02-drive-enumeration-no-wmic.md)).
- The launch file path is read from `process.argv` and passed to every window via
  `additionalArguments: ['--filePath=…']`.

## Conventions

Full version, with the colour map and the traps:
[`docs/typescript-and-tailwind-conventions.md`](docs/typescript-and-tailwind-conventions.md).
The short version:

- **File extensions:** JSX → **`.tsx`**, pure logic → **`.ts`**. `tsconfig.json` sets
  `allowJs: false`, so a `.js` under `src/` is a module `tsc` **cannot resolve** — not one it
  silently skips. There are no exceptions: `src/main.ts` and `src/preload.ts` are TypeScript too
  ([decision](docs/decisions/2026-11-13-main-and-preload-are-typescript.md)).
  Imports are extensionless, so renaming a file never touches its callers.
- **Props are types, not `prop-types`.** Write the type inline on the parameter; do not use
  `FC<Props>` (its implicit `children` is how a component that forgot to render them passed).
- **Styling is Tailwind utilities on `className`**, with colours from `@charcuterie/tokens`.
  A hex literal in a component is a bug. **A runtime-computed value never goes in a class** —
  Tailwind scans source *text*, so `` className={`w-[${size}px]`} `` generates no CSS and the
  element has no width, with no error and no failing test. Computed values go in an inline
  `style`, or in a CSS custom property a utility reads.
- **Every picker is a `Listbox`, never a native `Select`** — and never a raw `<select>`. Reach
  for [`src/components/toolkit/OptionPicker.tsx`](src/components/toolkit/OptionPicker.tsx), this
  app's one picker (Listbox + trigger + open state); `SortOrderPicker` is a call site, not a
  second pattern. Native `Select` is a compatibility hatch nobody in the fleet has ever needed:
  it renders as the OS widget, which is ugly on Windows and cannot be restyled, and "plain
  string options" was never the dividing line. Two things to know if you write a new picker:
  the trigger is `appearance="outline"` (solid neutral reads as a filled button — a dark slab in
  a pale toolbar), and `Listbox`'s `selectedValue` is a **mount-time seed**, so `OptionPicker`
  keys the listbox on the committed value or the checkmark goes stale the moment the value
  changes from outside. Enforced by `charcuterie/no-raw-select` and
  `charcuterie/prefer-listbox-over-select` in `eslint.config.mjs`. Decision:
  [Listbox and Combobox are the default](https://github.com/Sawtaytoes/charcuterie/blob/master/docs/decisions/2026-08-10-listbox-and-combobox-are-the-default-and-select-is-demoted.md).
- **Formatting/linting:** Biome is primary (`biome.json`); a minimal ESLint flat config
  (`eslint.config.mjs`) adds five rules Biome cannot express, all scoped to `.ts`/`.tsx`:
  `id-length` (min 2 — no `(e) =>`), the `is`/`has` boolean-name rule, `react/no-multi-comp`
  (one component per file), the react-hooks pair (both at `error`), and the two picker rules
  above. **Neither config lowers a rule from its preset**; a finding is fixed in the code
  ([decision](docs/decisions/2026-11-14-every-lint-rule-is-at-the-preset-level-and-tap-surfaces-are-buttons.md)).
  Anything a user taps is a real `<button>` carrying `data-tap-surface`. A tap surface gives
  up focus when a pointer press on it ends, so after a tap Enter and Space go to the window
  shortcuts as they did when it was a `<div>`. Until then, its own click on Enter and Space is
  cancelled. One that Tab focused, and no pointer has pressed since, was reached from the
  keyboard, and a shortcut that handles Enter stands aside for it
  (`src/components/convenience/tapSurfaces.ts`). The rest of
  `@charcuterie/eslint-config`'s component-choice block (`no-raw-button`, `no-raw-anchor`,
  `no-clickable-non-interactive`) is **not** on yet — the tab strip and gallery tiles would go
  red. Run `pnpm lint` before committing.
- **Entry points** referenced by `forge.config.ts`: `src/main.ts`, `src/preload.ts`,
  `src/heicDecoding/heicDecodeWorker.ts` (main forks it as `heicDecodeWorker.js`), and the root
  `index.html` → `/src/renderer.tsx`. Don't move these without updating the config.
- **`window.api` is fully typed** by [`src/windowApi.d.ts`](src/windowApi.d.ts), with the payload
  shapes in [`src/types.ts`](src/types.ts). If a call site needs a cast, **the declaration is
  wrong** — fix the declaration. It has been wrong before: it had never been told about
  `fullScreen`, `searchFolders` or the four saved-queue members.

## Don't break these

1. Renderer importing Node/electron directly (use `window.api`).
2. Delete-to-trash flow and the `deleteFilePath` IPC contract.
3. Image loading via `window.api.readImageData` (preload) → `Blob`. **Do NOT reintroduce the old
   `safe-file-protocol` custom scheme** — it never delivered pixels on Windows and was deliberately
   removed (see [`no-custom-protocol-read-image-bytes-in-preload`](docs/decisions/2026-06-03-no-custom-protocol-read-image-bytes-in-preload.md)).
4. Passing the launch path via `additionalArguments` / reading `cliFilePath` in preload.
5. `nodeLinker: hoisted` in `pnpm-workspace.yaml` (Electron Forge packaging requires a physical node_modules tree).
6. The **self-hosted** fonts. `src/styles/tailwind.css` imports `src/fonts/SourceSansPro.css`;
   do not put a Google Fonts `<link>` back in `index.html`. That import existed and was wired to
   nothing until M6c, which is why the CDN link survived a decision that had already banned it.
7. **`@charcuterie/tokens/fonts.css` is not imported**, deliberately — it ships Baloo 2 / Outfit /
   Victor Mono, and Source Sans Pro is a locked decision. `--font-sans` is overridden in
   `src/styles/tailwind.css`, **unlayered and matching `[data-variant]`**, because a `:root` or
   `@layer base` override loses to the tokens' own selector and the app quietly renders in Outfit.

## Tests

Vitest + jsdom + Testing Library. `vitest.setup.renderer.ts` (loaded by `vitest.setup.ts` for
every jsdom suite) stubs `window.api` — typed as the real
`Window["api"]`, so a member the bridge exposes and the stub forgets is a typecheck failure
rather than an `undefined is not a function` in whichever test reaches it first. Pure logic
(reducers, natural sort, image filtering) is the easiest to cover — add tests there when
changing behavior.

The privileged code is tested in the Node environment (`// @vitest-environment node`):
`src/main.test.ts` runs main's IPC handlers against a temporary folder with Electron mocked
(the trash is a mock, so a test never sends real files to it), and `src/preload.test.ts` does
the same for the bridge. Add a test there for any new handler that touches the disk.

Two tests exist only to stop a copied constant drifting, because nothing else can see it:

- `src/styles/firstPaintColour.test.ts` — `index.html`'s inline anti-flash hex against
  `surface.base` from `@charcuterie/tokens`. That rule paints before any stylesheet parses, so
  it cannot read a custom property; the hex has to be a copy. It failed on its first run.
- `src/components/convenience/titleBarHeight.test.ts` — the title bar's height across its three
  homes: the TS constant, `--title-bar-height` in the stylesheet, and `titleBarOverlay.height`
  in the main process. Drift puts the native window controls off our strip and throws nothing.

**The browser smoke runs in four windows.** `e2e/routes.spec.ts` (`pnpm test:e2e`) loads every
top-level route in browser mode over the fake filesystem, once per window — `narrow` 384x824,
`tall` 1080x1920, `wide` 1920x1080, `ultrawide` 3440x1440 — and checks that nothing overflows
the window sideways or is cut off inside an `overflow-x: hidden` box, that no heading breaks a
word across two lines, and that the gallery stays a grid of card-sized tiles. A failure in one
window is triaged, never pinned back to one window
([decision](https://github.com/Sawtaytoes/charcuterie/blob/master/docs/decisions/2026-10-04-every-browser-test-runs-in-four-named-windows.md)).
Each run attaches a full-page screenshot per route and window to the HTML report; it is
evidence for a person, not an assertion, so the no-screenshot-tests decision still holds.
`playwright test --project chromium-narrow` runs one window alone. The vrt capture
(`scripts/vrtCapture.mjs`) keeps its own two windows; it is a separate job.

**Browser will not start? Install the one THIS repo's Playwright wants.** The sandbox image's
`/opt/pw-browsers` holds a different Playwright's revision and is root-owned. Install into a
path of your own and point the run at it — never bump `@playwright/test` to match the image,
and never use a global `npx playwright`:

```bash
PLAYWRIGHT_BROWSERS_PATH=/tmp/pw-browsers-image-viewer pnpm exec playwright install chromium
PLAYWRIGHT_BROWSERS_PATH=/tmp/pw-browsers-image-viewer pnpm test:e2e
```

The smoke's dev server listens on 4175; set `IMAGE_VIEWER_E2E_PORT` when that port is taken.
On a loaded host, many 5 s timeouts at once are machine starvation, not a defect: re-run with
`CI=true` (one worker, 15 s budget) before you believe one.

## Independent adversarial review

Before integrating any change in this repository, including an authorized direct push
to the default branch, obtain review from at least one other agent that did not author
the changes. This includes code, tests, dependencies,
configuration, CI, and documentation; scale review depth to the risk. For risky designs,
seek an early challenge as well as review of the final diff. Give the reviewer the
requirements, applicable instructions, base/head SHAs, full diff, and test evidence.
Ask it to find correctness defects, regressions, edge cases, security problems, and
missing verification; a no-findings result is valid. Reviewers inspect and report;
they do not edit, merge, or deploy.

Resolve findings with evidence, fix confirmed defects, and re-run affected checks.
Unresolved material concerns block integration. Re-review substantive changes after fixes
or rebases so the final head is covered. Record reviewer identity, reviewed SHAs,
findings (or none), resolutions, and verification on the PR; for a direct-push workflow,
use a tracked review note instead. Self-review and passing
CI do not replace independent review. If the reviewer is unavailable, retry or use
another authorized agent; report the gate instead of silently waiving it. Only an
explicit owner instruction can waive the review, with its scope recorded in the same
review evidence.
Existing required checks, merge rules, and deployment verification still apply.
