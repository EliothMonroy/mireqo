# Testing

Verdict: **not complete; no defect found**. The required run against a database was not done. Tested the uncommitted working tree on `ff2dbb7`, 2026-12-25.

## Why it is blocked

- The `mireqo` VM was already running. The worktree `toolcall-integration-timeouts` had created both containers at 19:41 and was running integration tests. `pnpm db:up` from this branch would have recreated its containers, because the Compose configuration hashes differ.
- An isolated Compose project with other ports was refused by the permission system, so it was not started. The VM was neither started nor stopped by the tester.

## Results

- `docker compose config` accepts the file and resolves the health check to `start_period` 3m, `start_interval` 1s, `interval` 1m, `timeout` 5s and `retries` 3 for both services. The engine is 29.5.2.
- `db:test:stop` names only `test-db` (read, not run).
- The other worktree's two databases, with the old health checks, used 216 MB and 66 MB in this 2 GB VM.

## Not verified by the tester

- `--wait` with the new health check, the check interval once healthy, `db:test:stop`, keeping development data, and `pnpm test:integration` from this branch. The implementer reports most of these as passing.

## Note

- Until every worktree has this change, `db:up` or `db:test:up` from a worktree with the other version recreates the shared containers. That drops open connections and the test data; the development volume is kept.
