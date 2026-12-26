# Implementation

Measured on the 14-core, 24 GB development Mac on 2026-12-25, with other projects running. CPU seconds are the comparable figure; elapsed times depend on the load.

## Result

- Typecheck of all packages: 10.4 CPU s; of the remaining package: 4.4 CPU s.
- Format check: 8.0 CPU s without a cache, 3.1 with it.

## Checks

- A type error added to `apps/backend/src` made `pnpm build` exit 1.
- A badly formatted script made `format:check` exit 1; so did one that had been cached as correct and was then changed.
- Two full checks exited 1 at one mobile test, `nothing above or below the rows changes height…`. That test waits one timer tick for a query, which is a race that exists on `main`; the `codex/compute-mobile-tests` branch fixes it. No other step failed.
