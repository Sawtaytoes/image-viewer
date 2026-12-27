# 2026-06-03 — Keep the docs paper trail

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

Maintain the docs paper trail: general steps in `docs/`, agent/worker prompts in `docs/workers/`, decision rationale in `docs/decisions/` (formerly `docs/research/`), plus a slim `AGENTS.md`. Commit and push in chunks representing the work done, and commit only your OWN changes.

## What was rejected ("no, that's wrong")

One big end-of-session commit; sweeping unrelated working-tree files into commits.

## Why

A scoped paper trail keeps rationale discoverable and keeps commits reviewable. Mixing in unrelated changes muddies history.

## How to honor it

Keep this `docs/decisions/` directory as part of the trail; use `TEMPLATE.md` for new decisions; commit and push only your own changes in chunks.

## Evidence

"commit and push only your changes." — private chats (their IDs are kept in the private project notes)

## Related

[[2026-05-07-commit-and-push-as-you-go]]
