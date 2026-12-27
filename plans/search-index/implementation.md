# Implementation

State: implemented and verified by the implementer; ready for the tester. Nothing is committed.

This prepares for growth. With today's 198 events nobody will notice it: a search gets about 2 times faster, from roughly 20 to 10 ms on a busy Mac. Real events are planned but on hold.

## Changes

- `db/event-search-migration.ts` (005): `catalog_events.search_text`, a stored generated column with the event's normalized words. No index.
- `search.ts`: a query word must appear after a space in `search_text` (`strpos`, literal). Nothing is normalized per request.
- `browsing.ts`: date conditions are ranges on `order_key`; only today's exact times are compared with the instant. The upper end is `0:<date>:2`, after every key of that day, so no date arithmetic is needed (this also keeps the permitted range to 9999-12-31 working).
- `browsing.ts`, `catalog.ts`: page queries name their columns, so the text is not sent to Node.
- `db/cli.ts`, `db/database.ts`: `db:migrate` allows 10 minutes per statement. With the API's 2 seconds, migration 005 would fail on a filled table. API and worker timeouts are unchanged.
- `packages/contracts/src/search.ts`: comment, and the character class is no longer exported because its only user is gone.
- `build.md`, `architecture.md`.

Files shared with other work: `catalog.ts` (one line, in the legacy list), `packages/contracts/src/search.ts`, `test/integration.test.ts`, `test/event-details-integration.ts`, `test/catalog-integration.ts`, `build.md`, `architecture.md`. A test that copies a whole `catalog_events` row into an insert must now leave out `search_text`.

**Time zones.** `orderKey()` uses the event's zone and filters use the area's. They cannot differ today: the contract accepts only `America/Mexico_City` for both, and a response with another zone fails validation. A unit test fails when a second zone is allowed; `architecture.md` says what to change first.

**Word length.** Words are not cut, so there is nothing to prove for long ones.

## Stored text (a) or stored words with GIN (b)

Real API, median ms, a and b side by side:

| Events (load)      | Common word a / b | Three words a / b | Rare a / b  | No match a / b |
| ------------------ | ----------------- | ----------------- | ----------- | -------------- |
| 2,000 (40)         | 20 / 20           | 31 / 16           | 24 / 18     | 33 / 19        |
| 10,000 (35)        | 31 / 35           | 53 / 19           | 40 / 6      | 64 / 18        |
| 100,000 (14 to 17) | 113-117 / 131-140 | 167-255 / 38-49   | 270-321 / 5 | 257-292 / 4-6  |

At 198 events both take the same time. The 100,000 row used lz4 compression for (a), which made no measurable difference, so the migration keeps the default.

| 10,000 events              | Before | a      | b      |
| -------------------------- | ------ | ------ | ------ |
| Table and indexes          | 17 MB  | 24 MB  | 36 MB  |
| Batch insert, ms per event | 0.05   | 0.42   | 0.61   |
| 100,000, table and indexes | 169 MB | 244 MB | 341 MB |

Chosen: **(a)**. It keeps search more than 10 times faster at 10,000 events and answered within the timeout at 100,000 at a load of 14 to 19. It needs no index, no query syntax and no length limit. Both have the same cost for a common word, which decides the capacity: under 10 and 50 clients at 100,000 events they gave the same throughput. (b) is far faster for rare words, and about twice the throughput with 50 clients at 10,000.

**Limit of this choice:** on a very busy Mac (load about 30) with 100,000 events, some searches with (a) did pass 2 seconds: at least one of 10 three-word searches answered 503, and walking to page 10 failed once. (b) was not run at that load. Consider the GIN index before one area has about 40,000 upcoming events.

## Before and after

Real `createApp` and `createCatalog` through `app.inject`, alternating requests. Node 24.20, PostGIS amd64 under Rosetta (2 CPUs, 2 GB). The Mac was busy the whole time, so the times are pessimistic. Median / p95 ms; n = 20 for each cell, 10 at 100,000. The before value at 100,000 is the 2-second timeout.

| Request          | 198 (load 18)         | 2,000 (load 20)     | 10,000 (load 27)       | 100,000 (load 28)     |
| ---------------- | --------------------- | ------------------- | ---------------------- | --------------------- |
| Common word      | 18 / 31 → 15 / 24     | 142 / 163 → 12 / 16 | 1119 / 1404 → 35 / 40  | 503 → 557 / 1360      |
| Rare word        | 20 / 35 → 14 / 33     | 267 / 290 → 13 / 20 | 2819 / 3400 → 62 / 117 | 503 → 414 / 833       |
| No match         | 21 / 32 → 9 / 40      | 265 / 283 → 13 / 22 | 2816 / 3427 → 60 / 97  | 503 → 456 / 988       |
| Without text     | 12 / 24 → 14 / 29     | 17 / 24 → 15 / 28   | 29 / 91 → 19 / 99      | 438 / 545 → 209 / 382 |
| Discover default | 4.6 / 7.5 → 4.6 / 8.7 | 8.5 / 14 → 6.4 / 13 | 18 / 85 → 9.8 / 69     | 287 / 586 → 12 / 95   |
| Today            | 3.2 / 4.2 → 2.7 / 4.1 | 11 / 22 → 7.4 / 15  | 23 / 87 → 7.9 / 65     | 361 / 740 → 17 / 59   |
| Weekend          | 6.7 / 12 → 6.9 / 12   | 11 / 19 → 6.6 / 18  | 20 / 81 → 15 / 104     | 290 / 570 → 7.9 / 73  |
| Free             | 11 / 16 → 11 / 22     | 11 / 32 → 9.4 / 31  | 21 / 52 → 25 / 85      | 231 / 358 → 16 / 197  |
| Music            | 7.4 / 17 → 6.1 / 24   | 7.4 / 20 → 7.1 / 21 | 16 / 77 → 17 / 68      | 192 / 248 → 29 / 121  |
| Page 15          | 8.3 / 16 → 9.0 / 22   | 8.5 / 21 → 8.5 / 30 | 10 / 27 → 11 / 107     | 16 / 184 → 17 / 48    |

- **Text search is 10 times faster from about 2,000 events** (12, 21 and 20 times), and 32 to 47 times at 10,000. The hunt's prototype with GIN reached about 450 times for a search without a match.
- **Date filters are 10 times faster only near 100,000 events** (7 to 37 times there; 1.3 to 3 times at 10,000 for default, today and weekend).
- Rows read, which do not depend on load, at 10,000: default 3,914 → 46, today and weekend 3,875 → 7. Free and music still read all 10,000, because PostgreSQL expects few matches and prefers a full scan; they gain nothing until the catalog is larger.
- A text search still compares the stored words of every upcoming event of the area. It no longer prepares them.

**Concurrent clients** (five Discover sections, then one search; pool of 5; two rounds each; correct answers per second):

| Events  | Clients | Before   | After    | Failed requests before → after  |
| ------- | ------- | -------- | -------- | ------------------------------- |
| 198     | 10      | 170, 137 | 208, 388 | 0 → 0                           |
| 198     | 50      | 461, 213 | 943, 254 | 0 → 71 connection resets        |
| 2,000   | 10      | 26, 31   | 151, 92  | 0 → 0                           |
| 2,000   | 50      | 36, 46   | 158, 126 | 51% → 6%                        |
| 10,000  | 10      | 15, 16   | 82, 127  | 19% → 0                         |
| 10,000  | 50      | 44, 35   | 253, 286 | 53% → 2%, all connection resets |
| 100,000 | 10      | 12, 4    | 40, 20   | 45% → 4%                        |
| 100,000 | 50      | 3, 8     | 88, 70   | 92% → 21%                       |

The 100,000 rows are from a load of 19. At a load of 32 the new code failed 13% of requests with 10 clients and 70% with 50; the old code failed 82% and 98%.

The connection resets come from the load client on this machine; the hunt saw them with the old code too, and so did this run at larger sizes. Their cause is not investigated.

**Migration on a filled table** with the real `db:migrate`, node start included: 0.5 to 2.8 s at 198, 0.9 to 6.7 s at 2,000, 2.5 to 8.2 s at 10,000, 46 s at 100,000. The table is locked meanwhile, so the API answers 503. The old API code can run on the new schema; the new code needs the migration first.

## Checks

- Test first: on the old code `verifyQueryCost` failed (3,007 rows read for the default listing) and so did the upgrade test, while `verifyCatalogEquality` passed, which shows that its reference rules are today's rules.
- `verifyCatalogEquality` (integration): 150 generated events and 240 searches against the old rules, with four clocks around local midnight.
- `verifyQueryCost` (integration): with 3,000 past events, no catalog statement reads more than the area's 66 others, normalizes text or returns `search_text`.
- Large random comparison of untouched and new code (`equal.mjs`): 2,100 requests, 3,831 responses in three catalogs, 455 of them errors: items, order, total, cursor content and error code and message identical, 0 different.
- `pnpm test:integration` passed on the same state (21 s), with one replacement: the development database was off limits, so the connection that proves its rows unchanged went to a copy on the test server (`dev-standin.mjs`). **The unmodified command has not been run.**
- The rebuild in `build.md` was tried on a temporary table: updating a source column computes the stored value again, updating another column does not.
- `pnpm run check` passed once on the final state (load 15). State: `d48e1b867b3bc2c1ddf96ca6a2e8404e971031b2`. Only Markdown changed after it.

## Not measured

Native PostgreSQL without Rosetta, a quiet Mac, real event text, and a real PostgreSQL major upgrade.

## Left running

Colima profile `mireqo` and `mireqo-test-db-1` (54330), as asked. Databases `perf_198`, `pa_198` and `dev_standin` are for `integration.sh` and can be dropped; `sr_*` belong to the saved-refresh work.
