# 2026-06-03 — SSH is only for Gitea; push GitHub over HTTPS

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

The SSH-remote preference applies ONLY to Gitea. GitHub uses HTTPS. Push to BOTH remotes; never skip GitHub.

## What was rejected ("no, that's wrong")

Generalizing "SSH-only" to all remotes, and not pushing to GitHub.

## Why

The SSH preference is a Gitea-specific setup. GitHub is configured for HTTPS, and both remotes must stay in sync.

## How to honor it

When pushing, push to both Gitea and GitHub. Use SSH only for the Gitea remote; use HTTPS for GitHub.

## Evidence

"Push GitHub too. My SSH thing is only for Gitea, not GitHub." — private chats (their IDs are kept in the private project notes)
