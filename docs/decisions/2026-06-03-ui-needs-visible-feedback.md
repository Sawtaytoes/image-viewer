# 2026-06-03 — UI needs visible feedback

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

State changes need visible feedback. Animate opening/closing of panels, modals, and screen transitions; style anything clickable as a button.

## What was rejected ("no, that's wrong")

Instant/no animation on state changes; a clickable plain-text breadcrumb that didn't read as interactive.

## Why

Without animation the user can't tell what changed; without button affordance the user can't tell what's clickable.

## How to honor it

Add open/close animations on panels and modals. Give every clickable control a clear button affordance.

## Evidence

"Half the time, it's so fast, I can't tell what's happening"; "While the 'go back' arrow is a button, this one is not." — private chats (their IDs are kept in the private project notes)
