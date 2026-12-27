# 2026-06-04 — Multi-folder queue and side-by-side are core

- **Status:** Locked
- **Date:** 2026-06-04
- **Type:** Product decision
- **Supersedes:** —
- **Superseded by:** —
- **Deciders:** Kevin (owner) + agent
- **Source:** private chats (their IDs are kept in the private project notes); shipped as v2.0.0

## Context

This record predates the current template. The request behind it is quoted under Evidence.

## Decision (the rule)

The multi-folder queue + side-by-side(-by-side) panels are CORE features. Queue folders from the file browser via press-and-hold multi-select (with a fill animation); the queue header has a "clear queue" button; folders can be swapped between panels; removing/closing a folder drops it from the queue.

## What was rejected ("no, that's wrong")

Simplifying these features away; shipping without a clear-queue button.

## Why

Queueing folders and viewing them side-by-side is the point of v2.0.0. Press-and-hold multi-select and a clear-queue button are required ergonomics, not extras.

## How to honor it

Keep press-and-hold multi-select (with fill animation) for queueing, a clear-queue button in the queue header, panel swapping, and queue removal on folder close. Do not strip these.

## Evidence

"queue up a set of folders... press and hold (with animation)... triggers the 'select multiple' state"; "We also need a 'clear queue' button somewhere in the queue header." — private chats (their IDs are kept in the private project notes)

## Related

[[2026-06-30-queue-is-summonable-by-touch]]
