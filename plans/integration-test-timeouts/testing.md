# Testing

**Result: passed.**

Tested state: uncommitted changes on `ff2dbb7`, including untracked files, on 2026-12-25, after the fix for the first test round. Shared local test database, used only when it had no other connection. Development data was only read.

## Acceptance criteria

| ID   | Result | Evidence                                                                                                                                                                                                                      |
| ---- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass   | `pnpm test:integration` with the test database frozen for 4 s: passed in 86 s on the current code, load average about 100. First round: 4 of 4 passed, while `main` failed 2 of 2 with `Query read timeout`                   |
| AC02 | Pass   | `server.ts`, `worker/main.ts` and `db/cli.ts` call `connect` without limits, and the unit test of the default limits passes. First round: a default connection cancelled `pg_sleep(90)` at 2.0 s; the values have not changed |
| AC03 | Pass   | First round: test connections ended a silent server at 30.0 s, `pg_sleep(90)` at 60.0 s and a frozen network at 65.0 s. `test/connect.ts` still has these limits                                                              |

## Resolved defect

- D1: the check of the API's limit sent a query with that limit, so a stall at that moment failed the run. It is now a unit test of the default values that uses no database. In the integration test, only the case of an unreachable database still uses the API's limits, and it expects a failure.

## Automated checks

`pnpm run check`: the coordinator ran it on this state with exit 0. It was not repeated here.

## Observation

`lock-child.ts` holds its lock for 30 s and then finishes normally. A stall longer than that would fail an assertion instead of a query limit.

## Not verified

Stalls longer than 4 s, and more than one stall in a run.

## Second round

On 2026-12-25, commit `5da34cf` on `8a64632`, after the fix for F1. No database was used. The block that starts, waits for and ends the lock process was copied from the test and run on Node 24.20.0 with a stand-in process, a 3 s timer and no database assertions:

| Stand-in process                    | Result                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------- |
| Throws at once                      | Failed at once: `Lock child ended before it held the lock`                |
| Exits at once with 0                | Failed at once: `Lock child ended before it held the lock`                |
| Cannot be started                   | Failed at once: `spawn ... ENOENT`                                        |
| Prints nothing                      | Failed after 3 s: `Lock child timeout`                                    |
| Prints `LOCKED`, then is killed     | Passed                                                                    |
| Prints `LOCKED`, then exits itself  | Passed; the block did not hang                                            |
| Prints `LOCKED`, an assertion fails | Failed at once with that assertion                                        |
| Prints something else               | Failed with the assertion on `LOCKED`; the run ended when the process did |
| Throws at once, block from `main`   | Still waiting after 12 s                                                  |

No case left an unhandled rejection.
