# Review: backend and contracts

**Verdict: Successful.** The 8 bugs are fixed, and what was removed has no remaining user.

Reviewed: the whole uncommitted diff on `6771e47`, including the new files, in state `b13f795e6b16a13f98ea01caec488941108f40ad`. I computed the state again and it matches `testing.md`, so I did not repeat the full check or the integration tests.

## What I checked

- **Lost connections.** Read against the source of `pg-pool`. It listens to a connection only while that connection is idle. The new listener is added once per connection, before the pool stops listening, so no moment is left uncovered. The empty pool listener hides nothing: the pool reports only what the connection has just reported.
- **Jobs.** The recorded success is inside the job's transaction. A failure of either one undoes both. See finding 1 for what remains.
- **Error log.** I gave `describeError` errors with a secret in the message, in a nested error, in the code and in a line that looks almost like a stack line. None was logged.
- **Contracts.** The checks that left `isValidSearchRequest` and `isValidDiscoveryFilters` are in the route schemas, and the API validates those first. The app compares the search answer with its own request, so the removed checks of the echoed query are still covered. Impossible dates are still refused. The app does not store contexts, so no old `expiresAt` can come back from a phone.
- **Migrations.** The three migration files are unchanged, and so are the two migrations inside `migrations.ts`.
- **Deleted tests.** I compared each removed assertion with the ones that stay. Paging, tied order, stale cursors, outages and calendar boundaries are covered by the discovery and search tests and the unit tests. Areas that the app does not offer are covered by the details test.
- **`strict` in `tsconfig`.** The pinned compiler still refuses an implicit `any` and `null` for a string with the app's base settings.
- **Documents.** The changed passages of `architecture.md` and `build.md` match the code.
- **Secrets.** None. The only new passwords are invented ones in tests.

## Findings

None prevents success.

1. **A very slow commit can still be recorded as failed.** If PostgreSQL needs more than 2.5 seconds to answer the commit itself, the worker gives up waiting, and the commit can still succeed. The failure is then written over the recorded success. I read this in the code and did not reproduce it. It was so before, and no job exists today. Before the first live source, let the failure change only a run that is still `running`.
2. **Two small things in tests, no change asked.** One comment line in `catalog-queries-integration.ts` is too long, and the test of requests that Fastify refuses repeats the same code in each row.

## Limits

Those in `testing.md`. Not verified: simulators, and a restart of the whole database container.

## Delivery

- Changelog line added. No new idea for `backlog_ideas.md`.
- This file is part of the one commit on `codex/slop-backend`. The push and the PR against `main` follow it; the PR shows their result.
- The worktree and the branch stay, because the coordinator needs them for conflicts with the sibling PRs. The Colima profile and its databases keep running for another tester.

**Risk: low to medium.** The API and the app must be updated together.
