# Dependency security compatibility patches

The tar 8 overrides apply only to the pinned npm 11.16.0, pacote 21.5.1,
libnpmdiff 8.1.9, and node-gyp 12.3.0/12.4.0 callers. Each carries a tracked
API migration; raising a tar version without these changes breaks packaging.
Tar 8 requires Node 22 or newer, reflected in the root engine range. Packaging
and release CI use Node 24, and the application uses Electron's Node runtime.

- npm's existing unbundle patch also updates asynchronous archive listing and
  staged-manifest reads. Its deletion list and bundle cleanup guards are unchanged.
- Pacote converts archive creation's Web stream to a Node stream. Extraction
  retains its filtering, mode changes, ignore-file handling, and link refusal.
  Its pipeline drains the complete source after tar's end marker, so delayed
  integrity errors and cache writes finish before extraction resolves.
- Pacote sets executable bin modes in tar's `onWriteEntry` hook. Mutating a copied
  stat inside a create filter does not work reliably with bigint stats on Windows.
- libnpmdiff awaits listing and file bodies, preserving Buffer-based UTF-8 decoding,
  including a BOM. Its installed-package path collects the archive Web stream too.
  Name-only output still compares content before naming a changed file. Strict
  archive listing rejects malformed input instead of returning an empty diff.
- node-gyp passes the download as tar's `input` and drains it through EOF before
  accepting the existing checksum. Its local archive path is unchanged.

`pnpm check:dependency-patches` covers the real offline npm pack command, pacote
extraction and integrity failures, staged downloads through a local registry fixture,
archive modes and ignore files, traversal and link refusal, diff behavior, both native
header installers, and the existing npm bundle/cache/braces protections. Frozen
reinstallation and supported installer builds remain integration gates.

Remove the scoped overrides and patches when these parents support tar 8 directly.
Keep the existing npm unbundle deletions until npm stops bundling vulnerable copies.

## glob 15 for the installer makers

glob 7 has no release that fixes GHSA-c6wh-w8c3-cv3g and later glob advisories up to
15.0.13. Scoped overrides move glob to 15.0.20 for three callers only:
electron-installer-common 0.10.4 (the deb and rpm makers), @electron/asar 3.4.1
(through electron-installer-common and electron-winstaller), and rimraf 2.6.3
(through temp). glob 15 has no callback API, so each caller has a patch.

- electron-installer-common takes glob 14's promise `glob` instead of
  promisifying the module. The unpatched module throws when it loads.
- asar's `crawl` calls the promise `glob` directly. Like asar 4's own crawl, it
  passes `windowsPathsNoEscape: true` and sorts the results.
- rimraf's asynchronous branch takes glob's promise. `glob.sync` and
  `glob.hasMagic` still exist in glob 14.

`scripts/testGlobCallers.cjs` runs each patched call site in
`pnpm check:dependency-patches`. Remove these overrides and patches when
electron-winstaller, electron-installer-common, and temp no longer bring in
glob 7.
