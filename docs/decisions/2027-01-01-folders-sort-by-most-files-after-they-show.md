# 2027-01-01 — Folders sort by most files, after they show

- **Status:** Locked
- **Type:** Feature
- **Supersedes:** —
- **Superseded by:** —
- **Date:** 2027-01-01
- **Deciders:** Kevin (owner) + agent
- **Source:** Owner request, 2027-01-01.

## Context

The sort picker had "Name" and "Newest". The owner asked for a sort by the number of files
in a folder, on the same day he reported that folders on a network drive took too long to show.

## Decision (the rule)

The sort picker has a third order, "Most files". It puts the folders with the most files first,
using the number on each tile: the images in the folder and all its subfolders. Images in the
open folder stay in name order, after the folders.

Counting never holds the folder back. The folders show by name with "Counting files…" until every
one is counted, and then sort once.

## What was rejected ("no, that's wrong")

- Waiting for the counts before showing anything. Each count walks a folder's whole tree.
- Moving tiles each time a count arrives. A tile could move as the user taps it.
- Counting only the files directly in a folder. The order would not match the numbers on the tiles.

## Why

The owner's folders are on a network drive, where each folder read is a round trip.

## How to honor it

- `useDirectoriesByFileCount` does the counting and the order. It counts two folders at a time
  through the preload's count gate, and stops when the folder closes or the viewer covers it.
- It keeps the counts for the life of the window, so going into a folder and back does not count
  again. Counts older than five minutes are refreshed without the hint.
- It never counts at the drive list. That would walk whole drives.

## Evidence

"I wanna add another sort that allows you to sort by number of files in a folder" — owner,
2027-01-01.

## Related

- [A folder shows before its dates are read](2026-12-28-a-folder-shows-before-its-dates-are-read.md)
- [Sort persists per folder](2026-06-04-sort-persists-per-folder-images-and-folders-separate.md)
