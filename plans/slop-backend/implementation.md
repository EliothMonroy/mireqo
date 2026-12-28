# Implementation

- Base: `main` at `6771e47`
- Branch: `codex/slop-backend`, worktree `.worktrees/slop-backend`, not committed
- The status of each finding is in [tasks.md](tasks.md). One was skipped.

## Bugs fixed

The unit tests below failed before the fixes, for the expected reason. The saved job was reproduced with a script on the old code, and the same steps are now in the integration test. The integration test of the batch log was written after the fix and was not run without it.

| Bug                              | Now                                                                                                                                                                                                        | Test                                                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Lost database connection         | The API and the worker log `DATABASE_CONNECTION_LOST` and connect again for the next query, also when a query was running                                                                                  | `unit.test.ts` drops real sockets of a small fake server (`fake-postgres.ts`)        |
| Nothing logged for a 503         | Every catalog route and `/v1/ready` log the type, code and place of the original error. The batch logs the ID of an event that it leaves out. Messages are never logged, because they can hold stored data | `unit.test.ts` for all routes; the details integration test for a really invalid row |
| Database command hides the cause | It prints the message. For a network failure it prints only the code, because the message holds the address                                                                                                | `unit.test.ts` runs the command                                                      |
| NUL in `areaId`                  | 400 on all three routes; one shared `AreaIdSchema`                                                                                                                                                         | `unit.test.ts`                                                                       |
| Requests refused by Fastify      | The common error format; every 4xx keeps its status (400, 413, 414)                                                                                                                                        | `unit.test.ts`                                                                       |
| Lint rule                        | Any path through a `mobile` folder is refused in `src` and `test`                                                                                                                                          | `unit.test.ts` runs ESLint                                                           |
| Saved job recorded as failed     | The data and the recorded success share one transaction                                                                                                                                                    | The integration test refuses the success record with a trigger                       |
| Tests not type checked           | `tsconfig.json` of both packages covers the tests, and `pnpm check` runs it. The six errors are fixed. Contracts build with `tsconfig.build.json`                                                          | A wrong call put into each package's tests made `typecheck` fail                     |

## Other changes to know about

- Gone: `GET /v1/events`, `pnpm db:seed`, `WORKER_FIXTURE`, `WORKER_INTERVAL_MS`, the compiled backend, and `expiresAt` in responses. The token still expires after 24 hours.
- `parseEventsResponse` stays, because the app checks saved events with it.
- `pnpm build` compiles only contracts. Node runs the backend from its sources, as before.
- The random search test now compares the stored words with `normalizeSearchText`. With a narrower letter rule in the database it failed, as it should.
- Outside the backend: the app's `getEvents`, health reader, fixtures and its copy of the `SearchRequest` type (now from contracts), `scripts/check.mjs`, and the passages of `architecture.md` and `build.md` that became false.

## Checks

- `pnpm run check`: passed (43 tooling, 8 website, 12 contracts, 15 backend and 540 mobile tests).
- `pnpm test:integration`: passed on the same state, against PostgreSQL 17 in the Colima profile `mireqo`.
- State covered by both, as defined in the compute budget: `348debf91041ebd9b8f10fdaf1229c119569e174`.
- By hand: the API and the worker ran against the test database while all their connections were ended there. Both stayed up, logged the code, and the next request got 200.
- Nine deliberate faults in the changed parsers, token reader, connection listeners and test types were all caught.

## Limits

- The API and the app must be updated together, because the schemas refuse a missing or extra `expiresAt`. An installed development build only needs Metro.
- The new health check settings recreated both database containers once. The development data is still there. A worktree with the old `compose.yaml` recreates them again on `db:up`.
- The synthetic job can no longer be run by hand in the worker, and no test covers the worker's loop, as before.
- No test looks for the areas, details and discovery routes in the OpenAPI document any more.
- The app was not opened on a simulator.

## Left running for the tester

The Colima profile `mireqo` with the containers `mireqo-db-1` and `mireqo-test-db-1`. Use `DOCKER_CONTEXT=colima-mireqo`; the default Docker context was not changed. Stop them as described in `build.md` when no stage needs them.
