# Idle connections plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

node-postgres closes a pooled connection after 10 idle seconds, so the first request after a short pause pays for a new one: 43 ms against 1.3 ms at no delay (mostly the emulated local PostgreSQL) and 89 against 14 ms at 10 ms per trip. Set `idleTimeoutMillis: 60_000` in `connect()` in `apps/backend/src/db/database.ts`.

## Constraints

- 60 s, and no `min`. When a network silently forgets an idle connection, 4 of 4 requests failed after 2.5 s each because the pool kept using the dead one. A short comment gives this reason.
- Command-line tools and the worker use `connect()` too and must still end promptly (`db:migrate`, `db:seed:demo`, stop signals).
- Another agent changes `ready()` in the same file: do not touch it.
- Measure the first request after a pause of 15 s, before and after, at 0 and 10 ms delay, several samples; and check literally that the connection closes at 60 s.
- A test only if it is cheap and does not wait in real time.
- The change has a known trade-off, so the owner decides about merging. Describe it plainly.

## Extension, by the same planner on 2026-12-28

The first version made recovery from a silently lost connection slower, so the plan now also asks for this: a connection whose query timed out must not go back into the pool, so that a lost connection costs at most one failed request.

- The smallest correct way with pg 8.23.0 and kysely 0.29.5, about 15 lines at most, without patched or new dependencies. If it needs more or is fragile, the whole change is dropped.
- Only the client's `query_timeout` means a possibly dead connection. A cancel by the server (57014) proves that it lives: keep it.
- Transactions and the worker's advisory lock must not break, and `DATABASE_CONNECTION_LOST` must not become noise.
- Tests with the fake PostgreSQL for both cases, without real waiting. Repeat the loss simulation with a request every 5 s and every 15 s for the unchanged code, 60 s only, and 60 s with this fix.
- Bring the worktree up to `origin/main`, then run the full check and the integration tests once.
