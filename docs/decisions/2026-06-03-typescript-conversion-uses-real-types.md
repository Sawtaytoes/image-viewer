# 2026-06-03 — TypeScript conversion uses real types

- **Status:** Locked
- **Date:** 2026-06-03
- **Type:** Product decision
- **Supersedes:** —
- **Superseded by:** —
- **Deciders:** Kevin (owner) + agent
- **Source:** a private chat (its ID is kept in the private project notes); `docs/workers/convert-source-to-typescript.md`; branch `feat/typescript-conversion`

## Context

This record predates the current template. The request behind it is quoted under Evidence.

## Decision (the rule)

The JS→TS conversion uses REAL types: generics and correct DOM types (`HTMLElement`/`HTMLImageElement`), typed handlers like `PointerEventHandler` — not `as`/`any`/`unknown`.

## What was rejected ("no, that's wrong")

An `any`-heavy lazy conversion; hand-annotating `event: PointerEvent` instead of using `PointerEventHandler`.

## Why

Escape hatches (`as`/`any`/`unknown`) discard the type safety the conversion is for. Generics and DOM types carry real information.

## How to honor it

Prefer generics/DOM types; convert in waves; don't standardize file extensions the wrong direction mid-migration.

## Evidence

"convert this to TypeScript without depending on a bunch of `as` and `any`, and `unknown`... use generics... PointerEventHandler instead of `event: PointerEvent`." — a private chat (its ID is kept in the private project notes)

## Related

[[2026-06-02-typescript-tooling-now-convert-later]]
