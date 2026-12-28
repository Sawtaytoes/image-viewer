# 2026-12-28 — A queue saved while a folder sorts keeps the image

- **Status:** Locked
- **Type:** Bug fix
- **Supersedes:** —
- **Superseded by:** —
- **Date:** 2026-12-28
- **Deciders:** agent
- **Source:** Follow-up from the slow-folder fix in v2.18.3

## Context

A gallery shows a folder before its final order is known
([decision](2026-12-28-a-folder-shows-before-its-dates-are-read.md)). An image tapped then opens by
path, and its column finds the index when the folder is listed. A saved queue stored only the index,
so a save before that point could reopen the column on another image. "Restart to update" saves the
same layout, so it had the same fault.

## Decision

A column that is still waiting for its folder's list is saved with its image path
(`startImagePath`) as well as its index. After a load or a restart, the column finds the image by path.

That column's index does not replace the folder's stored "where I left off" index, because the index
is not in the folder's final order. The column records its place once it finds the image, even when
the index did not change.

All other columns are still saved by index, as in
[the saved queue decision](2026-09-28-a-saved-queue-keeps-reading-positions-and-columns.md). Slots
without `startImagePath` still load.

## Why

The index of an unsorted list names a different image in the sorted list. The path does not change
when the order does.

## Evidence

`Pane.test.tsx` taps an image, saves before the folder is listed, loads the slot, and lists the folder
in another order. It covers "Load queue" and "Restart to update".
