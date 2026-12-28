# One-trip readiness implementation

Branch, base and worktree are in [tasks.md](tasks.md). Not committed.

## Changes (under `apps/backend`)

| File                       | Change                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/db/database.ts`       | `ready()` sends one statement: an `exists` for each of the four tables, naming the same columns, and `postgis_version()` |
| `test/unit.test.ts`        | "readiness asks the database once"                                                                                       |
| `test/integration.test.ts` | `verifyReadiness`: empty tables pass; each missing table, column and PostGIS is refused with its own error code          |

`connect()`, the pool settings and the API are unchanged. `architecture.md` and `build.md` stay true. No migration.

## Results

`/v1/ready`, coordinator's `trips.mjs`, demo events, 60 repeats, two runs for each value; load 4 to 5 before, 5 to 9 after.

|                              | Before                         | After                          |
| ---------------------------- | ------------------------------ | ------------------------------ |
| Database trips               | 5                              | 1                              |
| Bytes from the database      | 1,000                          | 219                            |
| Median (p95), no delay       | 1.9 (2.9) and 1.9 (2.1) ms     | 1.1 (1.8) and 0.9 (3.0) ms     |
| Median (p95), 10 ms per trip | 68.9 (76.8) and 66.7 (72.1) ms | 13.2 (14.8) and 13.5 (16.9) ms |

The start of the worker uses the same function; its time was not measured.

## Proof

A temporary database on the test server, copied for each case and dropped afterwards. Old and new `ready()` gave the same result in all 12 cases:

| State                         | Old and new | `/v1/ready` | Worker       |
| ----------------------------- | ----------- | ----------- | ------------ |
| Migrated, all tables empty    | Pass        | 200         | Starts       |
| Each of the 4 tables dropped  | `42P01`     | 503         | Exits with 1 |
| Each of the 6 columns dropped | `42703`     | 503         | Exits with 1 |
| PostGIS dropped               | `42883`     | 503         | Exits with 1 |

- A misspelled column in `ready()` fails the type check.
- The unit test failed on the old code (5 statements). `verifyReadiness` passes on the old code as well, so it guards behavior that was there before.
- Leaving out `search_text`, `postgis_version()` or the `catalog_source_records` part each fails the integration test. For `search_text` an older check in the upgrade test fails first.

## Checks

- `CI=true mise exec -- pnpm run check`: exit 0. State without Markdown: `b901092630ce39f9802647675361d535ebd20e56`.
- `pnpm test:integration` on the same state: passed.

## Known differences

- The 2-second statement limit now covers the whole check instead of each of five statements. A database that is that slow is reported as not ready sooner.
- `exists` finds a row without reading its values. The old check read one row of each table, so it could in theory have met a damaged value.

## Not verified

A real remote database: the 10 ms are added by a local proxy.
