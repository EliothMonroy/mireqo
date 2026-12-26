# Stop idle databases from using CPU and memory

## Goal

Local databases cost almost nothing while nobody uses them.

## Evidence

- Both containers run `pg_isready` every 2 s through x86 emulation. An idle container used 10.4 CPU s per minute.
- The VM reserved 4 GB while both databases used about 0.5 GB, on a host that was swapping.
- There was no command to stop the test database, so it stayed up.

## Scope

- Check health every second while starting, then once a minute.
- Add `pnpm db:test:stop`.
- Document a 2 GB VM and how to stop everything.

Out of scope: A native arm64 PostGIS image: it would remove the emulation, but it means a different image source, which is a dependency decision.

## Acceptance criteria

- `--wait` still returns as soon as a database is ready.
- The integration tests pass on a 2 GB VM.
- Development data is kept.
