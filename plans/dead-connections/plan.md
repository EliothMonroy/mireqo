# Dead connections plan

Approved by the coordinating agent (planner role) on 2026-12-28. It first belonged to a plan that also changed how long idle connections stay open. After the first review the planner split the work: this record and pull request hold only the fix below, and the idle time stays at pg's 10 seconds. Changing it is a separate, later pull request.

When a network drops a database connection without telling either side, a query on it times out after 2.5 seconds, and the pool hands the same dead connection out again. While requests come less than 10 seconds apart, it never recovers.

A connection whose query timed out and is still unanswered must not go back into the pool, so that each lost connection costs at most one failed request.

## Constraints

- The smallest correct way with pg 8.23.0 and kysely 0.29.5, about 15 lines at most, without patched or new dependencies.
- Only the client's `query_timeout` means a possibly dead connection. A cancel by the server (57014) proves that it lives: keep it.
- Transactions and the worker's advisory lock must not break, and `DATABASE_CONNECTION_LOST` must not become noise.
- Tests with the fake PostgreSQL for both cases, without real waiting. Repeat the loss simulation for the unchanged and the changed code.
