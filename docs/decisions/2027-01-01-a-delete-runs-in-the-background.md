# 2027-01-01 — A delete runs in the background

- **Status:** Locked
- **Type:** Behavior
- **Supersedes:** [2026-11-13 — Delete shows what it removes, with progress and a Stop button](2026-11-13-delete-shows-what-it-removes-with-progress-and-a-stop-button.md) (only where the progress and the report show)
- **Superseded by:** —
- **Date:** 2027-01-01
- **Deciders:** Kevin (owner) + agent
- **Source:** Owner request, 2027-01-01.

## Context

Since 2026-11-13 a delete kept its dialog open until it ended, and then showed a report to
close. On a network drive, where files are removed one at a time, that locked the app.

## Decision (the rule)

The question is the only part of a delete that holds the app. After "Yes", the dialog closes, the
deleted items leave the lists at once, and the delete runs in the background.

The title bar shows the delete: its name, its progress, and a Stop button. Pressing it opens the
details. A delete that went well clears itself after five seconds. One that was stopped or
failed stays there until the user reads or dismisses it, and its items come back to the lists.

Deletes run one after another. The details list the ones that wait, each with its own Stop.

## What was rejected ("no, that's wrong")

- A dialog that stays open during the delete, even with progress and a Stop button.
- Opening the report by itself when the delete ends. That interrupts whatever the user does then.
- A card over the corner of the window. It would cover images.

## Why

The owner does not want to watch or wait for a delete, and still wants to be able to stop it.

## How to honor it

- `requestDelete(targets, { onConfirmed })`: do what the user should see right away in
  `onConfirmed`. Its promise can resolve minutes later, when the user is in another folder, so
  never navigate or change the view from it.
- Every list of folders leaves out `hiddenPaths` and what is inside them, in any Windows spelling
  (`withoutHiddenPaths`). Each job hides its own paths, so one that ends cannot show what another
  still deletes.
- A list that nothing watches, such as search results, drops a path only after it was removed.
  What a Stop or a failure left on disk must show again.
- Progress is in `DeleteJobsContext`, apart from `DeleteItemsContext`, so it does not re-render
  every list several times a second.
- Main still stops a delete when its window closes or reloads, because its Stop button is gone.
  "Restart to update" is off while a delete runs.
- In fullscreen with an image open, the title bar is hidden, and so is the delete.

## Evidence

"During a delete, I also have to watch it. I don't wanna watch it. Let it happen in the
background. Move the UI somewhere else. Sure, stopping it is nice, but I don't wanna have to be
locked into a modal while I wait either." — owner, 2027-01-01.
