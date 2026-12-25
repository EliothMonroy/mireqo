# Search and filters implementation

## Part 1: search API

Base `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27`, branch `t3/search-api-implementation-part-1`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-feeb46ac-59688f5e35af59be`. Changes are uncommitted.

### Changes

- `packages/contracts/src/search.ts`: query and response schemas, `parseSearchEventsResponse`, `searchCriteria` (the response's `query` echo), `isValidSearchRequest`, and the shared text rule (`normalizeSearchText`, `isValidSearchText`).
- `apps/backend/src/search.ts`: `GET /v1/search/events` filtering, matching and total in one repeatable-read transaction; route in `app.ts`.
- `apps/backend/src/signing.ts` and `browsing.ts`: signing, context validation, eligibility, date ranges and cursor paging extracted from `discovery.ts`. `createCatalog` creates one signer for discovery and search. Discovery behavior and its existing assertions are unchanged.
- `apps/backend/src/discovery-date.ts`: `searchDateRange` (next week, custom) and `hoursOfDay`.
- Tests: `search.test.ts`, additions to `unit.test.ts`, and `search-integration.ts` wired into `integration.test.ts`.
- `build.md` and `architecture.md` describe the endpoint. No migration, dependency or mobile UI change.

### Decisions within scope

- A word is a run of Unicode Alphabetic characters or ASCII digits, after removing combining diacritics, lowercasing and mapping `ς` to `σ`. SQL uses PostgreSQL's builtin `pg_c_utf8` collation. A one-off comparison over every code point assigned in Unicode 15.1 found that its Alphabetic set differs from Node's only for combining marks that are removed anyway.
- Non-ASCII digits are separators, because `pg_c_utf8` treats only `0-9` as digits.
- Accent folding removes combining marks, so `ñ` matches `n`. Letters without a decomposition (`ø`, `ł`, `ß`) do not fold.
- A custom range of at most 366 days counts both ends.
- A fixed price of 0 counts as `paid`, following the plan's definition by price kind.
- `query.category` is ordered music, market, art, outdoors; absent `q`, `from` and `to` are `null`.

### Commands and results (2026-12-24)

| Command (`mise exec -- …`)       | Result                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | exit 0                                                                        |
| `pnpm run build`                 | exit 0                                                                        |
| `pnpm run lint`                  | exit 0                                                                        |
| `pnpm run typecheck`             | exit 0                                                                        |
| `pnpm test`                      | exit 0: tooling 8, website 8, contracts 11, backend 5, mobile 69, all passing |
| `pnpm test:integration`          | exit 0: 1 of 1 passing                                                        |
| `pnpm run format:check`          | exit 1: only the nine known `plans/website-*` files                           |

`db:migrate`, `db:seed` and `db:seed:demo` ran against development. The API was started on port 3917, queried with `curl` (keyword, combined filters, long query, invalid `q`, duplicate category, unknown area), and stopped.

While other work on the host pushed the load average above 300, `pnpm test:integration` failed with statement timeouts, including in `create extension postgis`. It passed once the load fell.

### Limitations

- Text is normalized for each row on each request, without an index. A long query first exceeded the 2-second statement timeout; the SQL now builds each event's text once per query. This suits the demo catalog (66 events per area), not a large one, which would need stored normalized text and a migration.
- Characters added after Unicode 15.1 can split differently in Node and PostgreSQL.
- The shared text rule uses `String.prototype.normalize` and Unicode property escapes; it has not been run under Hermes on a device. Part 2 must verify this.
