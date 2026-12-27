# Plan: indexed search and date filters

Approved plan, as given by the coordinating agent (planner role) on 2026-12-26. "hunt" is the performance hunt's folder outside the repository.

## Goal

Text search and date filters must not reprocess the whole catalog on each request.

## Evidence

At today's 198 events a search takes 8 ms and there is no 10x win. At 2,000 events text search is 103-191 ms against 2.5-5 ms (20-77x) in a prototype, and at 30,000-40,000 it passes the 2 s statement timeout and answers 503. Real events are planned but on hold, so this is preparation for growth, and the pull request must say so.

## Do

1. First compare two stored forms through the real API at 198, 2,000, 10,000 and 100,000 events: (a) stored normalized text searched with `strpos`, without GIN; (b) stored words with a GIN index. Choose the simplest one that keeps search 10x faster at 10,000 and below the timeout at 100,000. Record the comparison and the reason.
2. A new migration (005; never edit 001-004) adds the stored, generated column, and the index if chosen. Freeze its SQL in the migration. The query side must stay equal to `normalizeSearchText` in `packages/contracts`. If words are cut to a length, prove that no permitted query is affected. Write down the Unicode/collation upgrade risk (`pg_c_utf8` is PostgreSQL's builtin and may change in a major version) and how to rebuild. Keep the schema interface, readiness check and migration/upgrade tests in step; seeds and existing writes must keep working unchanged. Selecting all columns must not send the new column to Node.
3. Date filters use the existing `(area_id, order_key, id)` index through a range on `order_key`, with the exact-instant check only for today's rows. `orderKey()` uses the event's own schedule time zone while filters use the area's: check whether these can differ, and stay correct if so.
4. Same results as today: items, order, total, cursors and errors identical. Test equality of old and new queries with many generated events and queries, including accents, final sigma, combining marks, punctuation, digits, literal `% _ '` and `:*`, events near local midnight, and past, date-only and unannounced ones. Put a compact version into the integration tests; keep the large random run in hunt/.

Update `build.md` and `architecture.md`.

## Out of scope

Mobile code, new endpoints (another agent adds an event-details batch endpoint in `app.ts`/`catalog.ts`; stay in `search.ts`, `browsing.ts`, `discovery.ts` and `db/`), pool size and timeouts.

## Verification

Measure p50/p95 before and after, interleaved, for text search (common, rare, no match), search without text, discovery default/today/weekend/free/music and a deep page, at 198, 2,000, 10,000 and 100,000 events; also write cost, storage and migration time. Bad conditions: 10 and 50 concurrent clients, 100,000 events against the 2 s timeout, a migration on a filled table. Never touch the development database (54329).
