# Dead connections testing

Independent test on 2026-12-28, macOS, test database in the local container (PostGIS). Code state without Markdown: `c1a8acba4a1b30319aa103148fe1d50054e33d28`. The diff against `51a3019` holds only this fix, its test and what that test needs in `fake-postgres.ts`.

## Silent loss

All open connections are lost, new ones work. Failed requests to `/v1/areas` (503 after 2.5 s):

| Requests                    | Unchanged | Changed |
| --------------------------- | --------- | ------- |
| One every 5 s               | 8 of 8    | 1 of 8  |
| One every 15 s              | 0 of 8    | 0 of 8  |
| 5 at once every 5 s, 5 lost | 20 of 20  | 5 of 20 |

The cost is one request for each lost connection, so up to five for each API process.

## A pause that ends by itself: slightly worse

All traffic, also of new connections, is held and then delivered; nothing is lost. `connect()` against the fake PostgreSQL, four runs, failed queries (min to max):

| Pause | Queries      | Unchanged | Changed  | New connections |
| ----- | ------------ | --------- | -------- | --------------- |
| 3 s   | One in 0.5 s | 2         | 2        | 1 to 2          |
| 4 s   | One in 0.5 s | 3 to 4    | 3 to 5   | 3 to 4          |
| 6 s   | One in 0.5 s | 7 to 8    | 9 to 10  | 7 to 8          |
| 3 s   | One in 0.1 s | 10 to 11  | 15 to 16 | 5               |
| 6 s   | One in 0.1 s | 40        | 45       | 15              |

The unchanged code opened no new connection. It waits up to 2.5 s on the old one, which answers when the pause ends; the changed code has to connect again, which may take 1.5 s at most. So up to about five more queries fail during such a pause. With a pause of 2 s, and for all queries sent after any pause, both versions are the same.

## Edge cases, unchanged against changed

Run on the same three lines before the idle time was split off.

| Case                                                       | Unchanged                                             | Changed                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| 50 queries, SQL errors, rollbacks, a good and a failed job | 1 connection                                          | 1 connection                                            |
| 300 mixed queries, some over a query timeout of 150 ms     | 11 succeed; 275 fail in a transaction left open       | Only the 75 slow ones time out; never more than 5 open  |
| 12 waiting queries, 5 connections lost                     | All 12 fail                                           | 5 fail; the other 7 are answered 0.1 s later            |
| Table locked for longer than the statement timeout         | 57014, connections kept                               | The same                                                |
| `destroy()` while a query hangs                            | Ends when the query times out, nothing left open      | The same                                                |
| The process itself stops for longer than the query timeout | Connection kept                                       | A healthy connection is replaced                        |
| A value that cannot be serialized (a programming error)    | Connection kept                                       | A healthy connection is replaced                        |
| Job whose late answer comes after its rollback gave up     | Connection returns to the pool in an open transaction | The same: an older fault that this change does not mend |

A worker job that times out (repeated on the present state): its lock stayed held and the next run was skipped; now the lock is free and the next run succeeds.

No run had a leaked connection, an unhandled error from the changed code, or a `DATABASE_CONNECTION_LOST` line for a dropped connection.

## Checks

- Faults put in on purpose (before the split, same lines and same test): `_activeQuery` renamed, no `end()`, and every connection ended. The new test failed each time. On the present state it passed 40 of 40 repeats.
- `pnpm run check`: exit 0 (scripts 49, website 10, contracts 12, backend 17 and mobile 619 tests).
- `pnpm test:integration` under the shared lock: passed on this state.

Not verified: a real network, a production database, TLS.
