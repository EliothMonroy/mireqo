# One-trip readiness testing

Independent test on 2026-12-28 of the uncommitted change on `953ff46`. **Passed.** State without Markdown, after the test change below: `9a83305eee4d7eb3a2b6af8062ce2baa097a0b89`. The application code is as the implementer left it.

## Numbers

`trips.mjs`, demo events, 60 repeats, old code from the main checkout at the same commit, old and new in turn, load 5 to 7.

| `/v1/ready`                  | Before                         | After                          |
| ---------------------------- | ------------------------------ | ------------------------------ |
| Database trips               | 5                              | 1                              |
| Bytes from the database      | 1,000                          | 219                            |
| Median (p95), no delay       | 1.8 (3.7) and 2.1 (3.9) ms     | 0.7 (2.8) and 0.7 (1.9) ms     |
| Median (p95), 10 ms per trip | 66.3 (73.4) and 66.8 (71.4) ms | 13.8 (17.4) and 13.6 (15.5) ms |

## Old and new compared

Both versions of `ready()` ran against a temporary database on the test server, now dropped. 31 states, 30 with the same result:

| State                                                                      | Old and new                                      |
| -------------------------------------------------------------------------- | ------------------------------------------------ |
| No migrations                                                              | `42P01`                                          |
| Migrated and empty; with demo events                                       | Pass                                             |
| A role without `select` on any one table, or on any one of the six columns | `42501`                                          |
| A role that may read only the needed columns                               | Pass                                             |
| A role without the right to run `postgis_version()`                        | `42501`                                          |
| Any one table locked, real time limits                                     | `57014` after 2.0 s                              |
| Database accepts the connection and then hangs                             | Read timeout, 2.5 s                              |
| Database hangs while connecting                                            | Connect timeout, 1.5 s                           |
| Nothing listens                                                            | `ECONNREFUSED`                                   |
| Each table takes 0.3 or 0.45 s                                             | Pass                                             |
| **Each table takes 0.6 s**                                                 | **Old passes in 2.5 s, new `57014` after 2.0 s** |

So the columns inside `exists` are still required, each by itself. For a missing table the log line of the 503 has the same code and place as before; neither version names the table.

## The new tests

- **Gap found and closed:** leaving `details` out of `ready()` was not noticed, because dropping that column also drops the generated `search_text`. The test now renames each column instead. The same fault then fails with `catalog_events.details`.
- The old code fails the unit test (`5 !== 1`). Leaving out `browse_areas`, or the column of `catalog_source_records`, fails the integration test.
- **Rollback:** before and after `verifyReadiness`, these were equal: tables, indexes, columns, constraints, functions and extensions with their internal IDs, sequence positions, and the content of every table filled with demo events. No transaction stayed open, and PostGIS still worked on the same connections.

## Checks

- `CI=true mise exec -- pnpm run check`: exit 0.
- `pnpm test:integration` under the shared lock: passed.

## Not verified

A real remote database (a local proxy adds the 10 ms), and a damaged stored value: the old check read one row of each table, the new one reads none.
