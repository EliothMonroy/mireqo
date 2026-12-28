# Plan: App cleanup

## Goal

Remove the code and tests that the audit found unneeded in `apps/mobile/src`, without changing behaviour, except that the Upcoming and Past buttons on Saved use the shared chip.

The work comes from a read-only audit of `main` at `6771e47` on 2026-12-27. A second agent tried to show that each piece of code is needed, and only what failed that defence is listed in [tasks.md](tasks.md). The user approved it on 2026-12-28 with "fix everything".

## Limits

User decision: `list-filters-routes.test.tsx` goes; its unique combinations move to the sibling test. The second external link check in the app stays until real events exist. Data already stored on phones must stay readable.

## Acceptance criteria

- AC01: each task is done, or skipped with a reason in `tasks.md`. A finding that turns out to be wrong is skipped, not forced.
- AC02: each fixed bug has a test that fails without the fix, unless a test makes no sense; then the reason is recorded.
- AC03: behaviour outside the tasks is unchanged. A deleted test leaves no fault that matters uncaught.
- AC04: `pnpm run check` passes on the final state.
- AC05: `architecture.md` and `build.md` are true about the changed code.
