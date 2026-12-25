# Search and filters testing

## Part 1 (B02), 2026-12-24

**Verdict: FAIL**, one low-severity defect (T01). Everything else passed.

### Tested state

Base `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27`, uncommitted, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-feeb46ac-59688f5e35af59be`. SHA-256 over `git diff --binary HEAD` plus the checksums of untracked files, excluding this file and `tasks.md`:

- With the tester's tests: `1bf771596eadcb0fc4c4cf26f90f8bb419b99204d2d27afd79a92fd180c2c392`
- Without `search-boundaries-integration.ts` and all of `integration.test.ts`: `dcab5ad452dfd2f384227e25e5b922c31ca1b854c333ce47f69700d8b0588b18`

### Defect

**T01 (low, AC03):** a NUL byte in `areaId` returns 503 while the database is healthy, instead of 400.

```sh
curl -i 'http://127.0.0.1:3000/v1/search/events?areaId=%00&context=x'
# 503 {"error":{"code":"CATALOG_UNAVAILABLE",...}}; /v1/ready stays 200
```

`coacalco%00` does the same. The value reaches PostgreSQL in `areaRow` before the context is checked. The base commit behaves the same on `/v1/events` and `/v1/discovery/context`, so this is inherited; a fix limited to search keeps AC04. A regression assertion would expect 400 for `areaId=%00`.

### Commands (`mise exec -- pnpm …`)

| Command            | Result                                                                        |
| ------------------ | ----------------------------------------------------------------------------- |
| `run build`        | exit 0                                                                        |
| `run lint`         | exit 0                                                                        |
| `run typecheck`    | exit 0                                                                        |
| `test`             | exit 0: tooling 8, website 8, contracts 11, backend 5, mobile 69              |
| `test:integration` | exit 0, before and after the added tests (PostGIS test database, port 54330)  |
| `run format:check` | exit 1: only the nine known `plans/website-*` files (run before adding tests) |

Lint, typecheck and Prettier on `apps/backend/test` passed again after the added tests. Load average was 8–14 (1 minute); no timeouts.

### Evidence

HTTP checks used local APIs for this worktree and for a temporary `git archive` copy of the base, both on the development demo catalog (reference date 2026-12-24, 66 events per area). Both were stopped and the copy removed.

- **AC01: pass.** An oracle built only from `/v1/events` and event details, with its own matching, agreed on sampled keywords (prefixes, inner substrings, two words, punctuation, accented forms). LIKE, regex and SQL characters, controls, NUL in `q`, emoji, composed and decomposed accents and malformed percent-encoding gave 200 or 400. For every code point assigned in PostgreSQL's Unicode version, the SQL text rule split and folded like `normalizeSearchText`; Node's normalization was idempotent over the sampled sequences.
- **AC02: pass.** 1066 single and combined queries over three areas (641 non-empty, 3551 page requests, page sizes 1–30) matched the oracle's IDs, order and totals. The context's local date was 2026-12-24, so tomorrow, weekend and next week (into 2027) were covered. Added integration tests cover local midnight at the year and week end, and a month-end Sunday.
- **AC03: fail (T01).** Otherwise invalid, repeated, bracketed and empty parameters, ranges over 366 days, impossible dates, and contexts or cursors that were tampered with, oversized, from another area or from a restarted API returned 400; unknown area 404. A cursor reused after changing any single parameter returned 400; an equivalent spelling of the same query was accepted. A 100,000-character cursor gets Node's 431. OpenAPI lists the eleven parameters and 200/400/404/503; `category` is an array of unique values with default `form`/`explode`, matching `category=a&category=b` (`a,b` is rejected).
- **AC04: pass.** 1278 comparisons of areas, events, details, discovery context and discovery events (including errors, all pages and existing OpenAPI paths) showed no difference apart from tokens and context times. Changes to existing test files only add lines.

### Tests added

`apps/backend/test/search-boundaries-integration.ts`, called from `integration.test.ts`.

### Observations, not defects

- `q` counts raw code points, so 80 accented letters sent decomposed (160 code points) get 400.
- A context with `=` or `%00` appended is still accepted, because the signature decoding is lenient. This code moved unchanged from discovery.

### Unverified

Hermes execution of the shared text rule, mobile and native behavior (Part 2), production or large-catalog performance, and behavior when the 2-second statement timeout is hit. The 503 outage path was covered only by the existing integration test.
