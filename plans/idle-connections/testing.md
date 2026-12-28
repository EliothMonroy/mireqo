# Idle connections testing

Independent test on 2026-12-28, macOS, test database in the local container (PostGIS), load 3 to 8. Code state without Markdown: `a1e66805e53820b45360501cbb1bb4f3cc492e4e`, the same as in [implementation.md](implementation.md). No test or application code was changed. **Required verification passes.**

## Repeated measurements

First request after 15 s, median of 6 in ms. "Before" is the unchanged code at `51a3019`; both ran at the same time.

| Delay for each trip | Route     | Before | After | Implementer |
| ------------------- | --------- | ------ | ----- | ----------- |
| 0                   | Areas     | 50     | 3.3   | 48 to 5.1   |
| 0                   | Discovery | 56     | 9.9   | 53 to 11    |
| 10 ms               | Areas     | 104    | 17    | 92 to 13    |
| 10 ms               | Discovery | 147    | 58    | 139 to 64   |

New connections for each pause: 1 before, 0 after. Five idle connections closed after 10.0 s before and 60.0 s after.

Failed requests to `/v1/areas` after all open connections were silently lost. "Drop only" keeps the 10 seconds.

| Requests           | Unchanged | 60 s only | Drop only | Final   |
| ------------------ | --------- | --------- | --------- | ------- |
| One every 5 s      | 8 of 8    | 8 of 8    | 1 of 8    | 1 of 8  |
| One every 15 s     | 0 of 8    | 8 of 8    | 0 of 8    | 1 of 8  |
| 5 at once each 5 s | 20 of 20  | 20 of 20  | 5 of 20   | 5 of 20 |

With five lost connections and requests one after another, the first four all failed: the cost is one request for each lost connection, so up to five for each API process, not one in total.

Parallel load (8 at a time, 1,500 requests, 4 ms per trip): 363 requests/s before and 361 after, p95 33.6 and 33.8 ms, 5 connections, no failures.

## Edge cases, unchanged against changed

| Case                                                       | Unchanged                                             | Changed                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| 50 queries, SQL errors, rollbacks, a good and a failed job | 1 connection                                          | 1 connection                                            |
| 300 mixed queries, some over a query timeout of 150 ms     | 11 succeed; 275 fail in a transaction left open       | Only the 75 slow ones time out; never more than 5 open  |
| 5 of 12 waiting requests hold lost connections             | All 12 fail                                           | 5 fail; the other 7 are answered 0.1 s later            |
| Table locked for longer than the statement timeout         | 57014, connections kept                               | The same                                                |
| `destroy()` while a query hangs                            | Ends when the query times out, nothing left open      | The same                                                |
| Server ends 5 idle connections                             | 5 `DATABASE_CONNECTION_LOST` lines, next query works  | The same                                                |
| The process itself stops for longer than the query timeout | Connection kept                                       | A healthy connection is replaced                        |
| A value that cannot be serialized (a programming error)    | Connection kept                                       | A healthy connection is replaced                        |
| Job whose late answer comes after its rollback gave up     | Connection returns to the pool in an open transaction | The same: an older fault that this change does not mend |

No run had an unhandled rejection, a leaked connection or a `DATABASE_CONNECTION_LOST` line for a dropped connection.

## Faults put in on purpose

`_activeQuery` renamed, no `end()`, every connection ended, 10 s, and never closed: the new tests failed each time. The code was restored after each one.

## Checks

- `pnpm run check`: the implementer's run is cited, because the state is the same.
- `pnpm test:integration` under the shared lock: passed.
- The API and the worker exit 0 within 0.02 s of SIGTERM and SIGINT; `db:migrate` exits 8 ms after its last output.
- `db:seed:demo` was refused on the shared test database ("Demo identity collision") because the integration tests leave their events there. The unchanged code does the same, and both exit after 0.3 s. A successful seed run was not repeated here.

Not verified: a real network, a production database, TLS.
