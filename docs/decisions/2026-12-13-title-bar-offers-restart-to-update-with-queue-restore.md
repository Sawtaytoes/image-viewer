# Title bar offers Restart to update with one-shot queue restore

- **Status:** Accepted
- **Type:** Feature
- **Supersedes:** [2026-11-28 — The app updates itself, and the update runs from the next start](2026-11-28-the-app-updates-itself-and-the-update-runs-from-the-next-start.md) (point 2 only: the app still never restarts on its own, but now offers an explicit in-app restart button)
- **Superseded by:** —
- **Date:** 2026-12-13
- **Source:** Owner request, 2026-12-13.

## Decision

1. **Show a "Restart to update" button in the title bar once a new version is staged.**
   When `autoUpdater` emits `update-downloaded`, `main.ts` records the ready version from
   `startSelfUpdate` and broadcasts `selfUpdate:ready` to all renderer windows.
2. **Clicking "Restart to update" saves a one-shot restore snapshot and calls `autoUpdater.quitAndInstall()`.**
   The snapshot is written to `update-restore.json` in `userData`, separate from
   `saved-queue.json`, so the user's manual "Save for later" slot is never overwritten.
3. **The new version restores the queue and layout once on startup.**
   On mount, `WorkspaceProvider` calls `selfUpdate:consumeRestore`, which reads and deletes
   `update-restore.json`, seeds the per-folder last-viewed index store, and restores the
   queued folders and open panes.
4. **No automatic restarts.** If the user ignores the button, the staged update still runs
   from the next normal start.

## Context

On 2026-12-13, the owner asked whether Image Viewer could update while in use by
temporarily saving and reloading the queue and state, and chose a **Restart to update**
button in the title bar over an automatic idle restart.

## Why

- Gives the owner a visible signal that an update is staged and ready.
- Lets them apply an update immediately without losing their current queue, open columns,
  or reading positions, and without overwriting their manual "Save for later" slot.
