# Plan: Remove old evidence and outdated documents

## Goal

Remove finished test evidence, checksum lists and replaced plans, and correct documents that are wrong.

The work comes from a read-only audit of `main` at `6771e47` on 2026-12-27. A second agent tried to show that each piece of code is needed, and only what failed that defence is listed in [tasks.md](tasks.md). The user approved it on 2026-12-28 with "fix everything".

## Limits

Brand logo variants and the splash images stay. The files that the workflow requires for each plan stay. No code changes.

## Acceptance criteria

- AC01: each task is done, or skipped with a reason in `tasks.md`. A finding that turns out to be wrong is skipped, not forced.
- AC02: each fixed bug has a test that fails without the fix, unless a test makes no sense; then the reason is recorded.
- AC03: behaviour outside the tasks is unchanged. A deleted test leaves no fault that matters uncaught.
- AC04: `pnpm run check` passes on the final state.
- AC05: `architecture.md` and `build.md` are true about the changed code.
