# 2026-06-03 — Delete needs confirmation and guards stray Delete key

- **Status:** Locked
- **Date:** 2026-06-03
- **Type:** Product decision
- **Supersedes:** —
- **Superseded by:** —
- **Deciders:** Kevin (owner) + agent
- **Source:** private chats (their IDs are kept in the private project notes)

## Context

This record predates the current template. The request behind it is quoted under Evidence.

## Decision (the rule)

Deleting requires an explicit confirmation modal ([Enter]=yes / [Esc] or outside-click=no, with open/close animation). A stray `[Delete]` keypress must NOT delete without confirmation.

## What was rejected ("no, that's wrong")

The original no-guard delete-on-Delete-key behavior; a modal with no feedback or no dismiss-on-outside-click.

## Why

The owner accidentally taps Delete, and an unguarded keypress destroys files. A confirm modal with a clear escape hatch prevents that.

## How to honor it

Wire the confirm modal to the keyboard ([Enter]/[Esc]); show a clicked state on buttons; dismiss on outside-click or "no".

## Evidence

"I also accidentally tap the delete key too"; "can I make it so if I don't click 'yes', it closes the delete modal?" — private chats (their IDs are kept in the private project notes)

## Related

[[2020-11-28-delete-to-recycle-bin-via-electron-shell]]
