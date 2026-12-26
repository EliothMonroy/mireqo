# Implementation

- `apps/backend/src/db/database.ts`: `connect` takes optional limits; the defaults are the previous values.
- `apps/backend/test/connect.ts`: test connections with 30 s to connect and 60 s per statement.
- `apps/backend/test/integration.test.ts`, `lock-child.ts`: use them. The start of the lock process may take 60 s and lock recovery 30 s. The unreachable-database case keeps the API's limits.
- `build.md`: says that a busy machine slows the tests down without failing them.

## Measurements

Test database frozen for 4 s with `docker pause` once per run, alternating, at load averages of about 130 to 500:

| Code        | Runs | Result                                                                                     |
| ----------- | ---- | ------------------------------------------------------------------------------------------ |
| `main`      | 6    | 4 failed with `Query read timeout`; 2 passed because no query was running during the stall |
| This change | 6    | 6 passed, in 47 to 135 s                                                                   |

## After testing

The first version checked the API's limit with a query through a connection that had that limit, so a stall at that moment still failed the run. A unit test of the default values replaces it. The last 3 runs above use this version.

## Checks

- Both new assertions failed before the change and pass after it.
- Backend typecheck passes.

## After review

F1: the run now ends as soon as the lock process ends, names that cause, and shows the process's error output. Checked with a lock process that throws at its start, on 2026-12-25 at a load average of about 50 to 100:

| Code                                     | Result                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| `main` at `ff2dbb7`                      | Still running after 240 s, then stopped by hand                                       |
| This change                              | Failed after 94 s with `Lock child ended before it held the lock` and the child error |
| This change, normal lock process         | Passed in 84 s                                                                        |
| This change, normal, database frozen 4 s | Passed in 70 s                                                                        |

After the rebase onto `8a64632`, `pnpm run check` passes and `pnpm test:integration` passed in 71 s.
