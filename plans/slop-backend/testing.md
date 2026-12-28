# Testing

Result: testing passed. No defect was found in the application code.

- Branch `codex/slop-backend`, base `6771e47`, not committed.
- The implementer's state `348debf91041ebd9b8f10fdaf1229c119569e174` was still in place at the start.
- State after my test change: `b13f795e6b16a13f98ea01caec488941108f40ad`. Only `apps/backend/test/unit.test.ts` differs.

## Test change

Two log checks refused the word `private` anywhere in a log line. The log holds file paths, so the tests failed in any checkout under a folder such as `/private/tmp`. They now look for the planted values.

## Checks

On the final state, with Node 24.20.0 and PostgreSQL 17 in the Colima profile `mireqo`:

- `pnpm run check`: passed (43 tooling, 8 website, 12 contracts, 15 backend and 540 mobile tests).
- `pnpm test:integration`: passed.

## Own tests

The scripts ran from a scratch folder against the test database.

| Subject                | What was done                                                                                                                                                                                                  | Result                                                                                                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lost connection (AC02) | Real API: all connections ended five times while idle and three times during queries, and one statement timeout. Real worker: its one connection ended while idle. Job function: connection ended inside a job | Both processes stayed up. Running requests got 503 and the next ones 200. The next job on the same pool succeeded. The logs held no SQL, URL, password or search word. Both stopped normally on SIGTERM |
| Log of 503 and 500     | Seven routes and one failing route, 13 kinds of errors with a password, a URL and stored text in the message and other fields                                                                                  | All answered 503 or 500 in the common format. No leak, except for the made-up case under Limits                                                                                                         |
| Malformed requests     | Bad path, long path, unknown route, large body, broken JSON, NUL in every string parameter, 16 cursor and context cases                                                                                        | 400, 404, 413 and 414 in the common format. NUL never caused a failed query. Cursors behave as in the base                                                                                              |
| Same answers (AC03)    | Schema, seeded rows and 2,883 requests at three times, compared between base and branch                                                                                                                        | The only differences are the missing `expiresAt` and, in the OpenAPI document, the removed route, `expiresAt` and the new `areaId` pattern                                                              |
| Jobs                   | Success write that times out, failing job, lost connection, killed process, five races of two processes                                                                                                        | Data and success are stored together or not at all. One process runs and the other skips. A lost run is marked `interrupted`. The base kept the data and recorded `failed`                              |
| App                    | The app's own data functions read areas, context, discovery, search, details and batch from a running API                                                                                                      | All answers were accepted, on all pages                                                                                                                                                                 |
| Leftovers (AC05)       | Search in code, docs, environment file, CI and scripts for everything that was removed; changed passages read                                                                                                  | Only old plan records still name them. `expiresAt` stays inside the signed token, as intended. CI, `doctor` and the scripts do not need the backend build or `WORKER_INTERVAL_MS`                       |

## Deliberate faults

Ten faults in a scratch copy were all caught by kept tests: cursor ties, month and year end, time zone, accents, paid price, missing IDs of a batch, migration upgrade, seed repeatability, job lock, and success recorded outside the transaction. The month end is caught by the unit test only.

## Limits

- The log keeps lines of an error's stack that look like code places. A message that itself holds a line such as `    at name (postgres://...:1:1)` would be logged. No library here is known to write one.
- Node itself answers a request that is not valid HTTP (400) or has too large headers (431), in Fastify's own format, as in the base.
- For a refused login, the database command prints PostgreSQL's message, which holds the user name but not the password.
- The worker has no sources, so its loop was tested only without jobs. The job function was tested directly.
- The development database has no migration 005 (`event_search`). There `/v1/ready` and search answer 503 until `pnpm db:migrate` runs. This is not caused by the branch. I did not change that data.
- Not tested: simulators and a full restart of the database container.

The Colima profile and both databases are still running for the app tester.
