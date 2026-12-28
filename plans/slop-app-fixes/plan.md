# Plan: App bug fixes

## Goal

Fix the confirmed bugs in `apps/mobile/src`, each with a test that fails before the fix.

The work comes from a read-only audit of `main` at `6771e47` on 2026-12-27. A second agent tried to show that each piece of code is needed, and only what failed that defence is listed in [tasks.md](tasks.md). The user approved it on 2026-12-28 with "fix everything".

## Limits

No new features. Questions about the design (order of Event Details, horizontal rows, date language, a mark for today) are not part of this.

## Acceptance criteria

- AC01: each task is done, or skipped with a reason in `tasks.md`. A finding that turns out to be wrong is skipped, not forced.
- AC02: each fixed bug has a test that fails without the fix, unless a test makes no sense; then the reason is recorded.
- AC03: behaviour outside the tasks is unchanged. A deleted test leaves no fault that matters uncaught.
- AC04: `pnpm run check` passes on the final state.
- AC05: `architecture.md` and `build.md` are true about the changed code.
