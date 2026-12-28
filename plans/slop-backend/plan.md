# Plan: Backend and contracts: fix bugs and remove slop

## Goal

Fix the confirmed backend bugs, then remove the code, tests and options that the audit found unneeded in `apps/backend`, `packages/contracts` and `infrastructure`.

The work comes from a read-only audit of `main` at `6771e47` on 2026-12-27. A second agent tried to show that each piece of code is needed, and only what failed that defence is listed in [tasks.md](tasks.md). The user approved it on 2026-12-28 with "fix everything".

## Limits

User decisions: `GET /v1/events` and `db:seed` go. The external link checks in contracts stay until real events exist. No other API path, response or stored row changes, except that `expiresAt` leaves the responses.

## Acceptance criteria

- AC01: each task is done, or skipped with a reason in `tasks.md`. A finding that turns out to be wrong is skipped, not forced.
- AC02: each fixed bug has a test that fails without the fix, unless a test makes no sense; then the reason is recorded.
- AC03: behaviour outside the tasks is unchanged. A deleted test leaves no fault that matters uncaught.
- AC04: `pnpm run check` passes on the final state.
- AC05: `architecture.md` and `build.md` are true about the changed code.
