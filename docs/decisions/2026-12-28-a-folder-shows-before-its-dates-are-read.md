# 2026-12-28 — A folder shows before its dates are read

- **Status:** Locked
- **Date:** 2026-12-28
- **Deciders:** Kevin (owner) + agent
- **Source:** Owner report of slow folders after v2.17.3

## Decision (the rule)

A gallery shows a folder as soon as its names are read. Nothing that needs a disk
read per file or per subfolder may hold the folder back: dates, thumbnails, and
image counts all arrive afterward.

Work for a folder stops when the folder closes. It never delays the next folder.

## What was rejected ("no, that's wrong")

A spinner until every file in a folder sorted by "Newest" had its date read, one or
two files at a time.

Thumbnail and count walks that kept reading a folder's whole tree after the user had
opened another folder.

## Why

On a network drive each date costs a round trip, so a folder of 1,000 files stayed
blank for seconds. Node reads the disk on four shared workers, and up to two walks for
every tile on screen filled them, so the new folder waited behind the old one.

## How to honor it

- `readDirectory` calls `onNamesRead` before the first `stat`. `useFolderListing` shows
  those names after 200 ms (`isAwaitingDates`), under one "Sorting by date…" heading, and
  sorts once when all the dates are in. A folder that is dated sooner opens in date order.
- Only galleries pass `isShowingNamesFirst`. An image pane keeps its place by index, so it
  waits for the final order. An image tapped in a gallery is passed by path
  (`startImagePath`), because its index changes when the folder is sorted.
- Every per-file or per-subfolder read goes through a gate in `src/preload.ts`
  (`createSlotGate`). Do not call `fs.promises.stat` or `readdir` in a loop without one.
- Every such read takes `isStillNeeded` and checks it before touching the disk.
- Background dates stay at one at a time while an image loads, so paging to the next
  image does not stall.

## Evidence

"It used to lazy load stuff and async load. Now, nothing shows until it looks like the
whole folder and subfolders and other files have thumbnails."

Measured on a simulated drive with 5 ms per read, four workers, and 1,000 images sorted by
"Newest", opened from a parent with 40 busy folder tiles: the first tiles went from 4,265 ms
to 8 ms after the names are read (the gallery adds its 200 ms wait), and the full date order
from 4,265 ms to 1,360 ms.

## Related

- [Open folders update in place](2026-11-14-open-folders-update-in-place.md)
- [Keep list virtualization in the file browser](2020-11-19-list-virtualization.md)
