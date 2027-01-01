# 2027-01-01 — Every copy offers the update, and returns to its folder

- **Status:** Locked
- **Type:** Bug fix
- **Supersedes:** —
- **Superseded by:** —
- **Date:** 2027-01-01
- **Deciders:** Kevin (owner) + agent
- **Source:** Owner request, 2027-01-01.

## Context

The owner was still on 2.18.2 four days after 2.18.3 fixed slow folders, and got 2.19.1 only
by closing and opening the app. The owner asked for a way to update "on the fly without a restart".

"Restart to update" appeared only in the copy of Image Viewer that downloaded the update.
Each launch is its own process, and a copy that found the update already installed never showed
the button. Electron also refuses `quitAndInstall` in those copies.

## Decision (the rule)

Every open copy shows "Restart to update" once an update is installed, whichever copy downloaded
it. The restart returns to the folder that was open, as well as the queue and columns.

The button still restarts the program. Electron cannot replace its own running code, so one
click that comes back to the same place is the closest the app can get.

## What was rejected ("no, that's wrong")

- Calling `quitAndInstall` for an update another copy installed. Electron reports "No update
  available" and does nothing.
- Loading only new window code into the old program. The window and the program behind it would
  be different versions.

## Why

An update nobody is told about does not reach the owner.

## How to honor it

- `watchSelfUpdate` listens for `update-downloaded`, and also reads the installed versions from
  disk every 30 seconds, because the other copies get no event and their updater looks again only
  every four hours.
- `restartIntoInstalledUpdate` runs the same `Update.exe --processStartAndWait` command that
  Electron's `quitAndInstall` runs. The app quits only if that command is still running after two
  seconds. One that found no version to start ends at once.
- Main refuses the restart while any window deletes, and tells every window, so the button is off
  in all of them (`onDeleteRunningChange`).
- The folder is `browsedFolderPath` in `update-restore.json`. A file or folder the app was
  started with wins over it.

## Evidence

"It just upgraded me to 2.19.1 after restarting the app. It'd be good if we had a way to change
that on the fly without a restart." — owner, 2027-01-01.

## Related

- [Title bar offers Restart to update](2026-12-13-title-bar-offers-restart-to-update-with-queue-restore.md)
