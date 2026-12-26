# Implementation

Measured on the 14-core, 24 GB development Mac on 2026-12-25, with other projects running. CPU seconds are the comparable figure; elapsed times depend on the load.

## Result

- Full check on `main`: 60 to 65 CPU s. This branch, first run: 53 CPU s. Again on the same files: 4.9 CPU s and 7 s elapsed.

## Checks

- After independent testing, a failed step also removes an earlier pass of the same files.
- `node --test scripts/check.test.mjs`: 8 of 8 passed.
- `pnpm run check` exited 0, then 0 with four steps skipped; `pnpm run check --force` exited 0 with none skipped.
