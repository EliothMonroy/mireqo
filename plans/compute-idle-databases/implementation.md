# Implementation

Measured on the 14-core, 24 GB development Mac on 2026-12-25, with other projects running. CPU seconds are the comparable figure; elapsed times depend on the load.

## Result

- Idle development database: 10.4 CPU s per minute before, 1.8 after.
- Host CPU of the idle VM: about 13 s per minute before, 1.8 after.

## Checks

- On a 2 GB VM both databases became healthy and `pnpm test:integration` passed, using 453 MB of memory in the VM.
- `pnpm db:test:stop` stopped only the test database.
- These runs used a start period of 1 minute. It was raised to 3 minutes afterwards, and that version has only been validated with `docker compose config`.
