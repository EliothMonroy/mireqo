# Skip check steps that already passed

## Goal

Do not repeat a check step on files that already passed it in the same worktree.

## Evidence

- By a transcript heuristic, about 8 of 35 full checks in the history repeated one on unchanged files, often minutes later by the next persona.
- Editing only a plan document repeated the whole mobile test suite.

## Scope

- `scripts/check.mjs` runs the same steps in the same order and records each pass by the content of the files the step reads, the Node version and the installed packages.
- `--force` runs every step.

Out of scope: Sharing records between worktrees or with CI, and tracking inputs for each package.

## Acceptance criteria

- Any change to a file that is not Markdown repeats every step; a Markdown change repeats only the format check.
- A failed step, or one whose files changed while it ran, is never recorded.
- A skipped step is named, with the time it passed.
- A new checkout, including CI, runs everything.
