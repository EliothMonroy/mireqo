# One trip listings testing

**Result: passes.** Tested on 2026-12-28 by an agent that did not write the change. "Old" is `main` at `953ff46`, "new" is this worktree at state `8c25a7bfaab125ec7550bf967bbea514d3f29c5d`. No code or test was changed. PostgreSQL 17.5 with PostGIS, emulated on this Mac; load 4 to 6 on 14 cores.

## Same answers

I wrote a new comparison. Both sides had the same signing secret, so the bodies, with tokens and cursors, had to be equal byte for byte.

- **Valid requests:** 16,689 in 3 random runs, with 50,420 events: **0 differences**. They cover 7 clocks (local midnight and 1 ms before it, Sunday night, year end, both old daylight-saving changes), events within milliseconds of `asOf`, equal order keys, date-only and unannounced events, IDs with accents and emoji, all filters, and limits from 1 to 30. Walks through all pages had no repeated event, and the total was the number of events.
- **Bad requests:** 31,920 combinations of area, token, cursor and filter, in 8 states of the database. With a working database that has its areas there was no difference: this includes a changed dataset version, a boundary event that moved or went to another area, and no events at all. The disabled demo catalog also answers the same.
- **Differences, only with a broken or incomplete database:**

| State               | Request                                 | Old | New        |
| ------------------- | --------------------------------------- | --- | ---------- |
| Database broken     | Bad token or cursor, or unknown area    | 503 | 400 or 404 |
| Events table broken | Token of an older dataset version       | 400 | 503        |
| Area row missing    | Bad token or cursor for an offered area | 404 | 400        |

The plan accepted the first row. The other two were not in the records; neither can happen with a seeded catalog.

- **One snapshot:** a writer changed the area's name and its events together 1,500 times, twice. 13,723 answers of the new code: none mixed two states.

## Speed

`trips.mjs`, 30 repeats, median in milliseconds:

| Request          | Trips | No delay  | 10 ms per trip |
| ---------------- | ----- | --------- | -------------- |
| Discovery        | 4 → 1 | 1.7 → 0.8 | 60.0 → 14.3    |
| Discovery cursor | 5 → 1 | 2.1 → 0.8 | 71.3 → 14.2    |
| Search           | 5 → 1 | 2.2 → 0.9 | 74.6 → 14.5    |
| Search cursor    | 6 → 1 | 2.6 → 1.0 | 89.3 → 14.5    |
| Search text      | 5 → 1 | 2.2 → 0.9 | 75.1 → 14.5    |

**100,000 events: the new form is not slower.** Old and new took turns in one process on one database, 200 pairs each. Mean difference with its 95% interval:

| Request       | Old   | New   | Difference   |
| ------------- | ----- | ----- | ------------ |
| Discovery     | 1.6   | 0.8   | -0.84 ± 0.05 |
| Search        | 50.2  | 48.8  | -1.31 ± 0.40 |
| Search cursor | 50.9  | 49.5  | -1.15 ± 0.39 |
| Search text   | 56.8  | 55.7  | -1.14 ± 0.54 |
| Time of day   | 126.0 | 126.0 | -1.15 ± 1.05 |

The implementer's three slow runs did not come back. Their cause stays unknown, but the plans and the pages read are the same.

**In parallel** (5, 10 and 25 requests, 25 rounds each, 10,000 and 100,000 events): the median time of a round was lower in all 18 cases. At 25 time-of-day searches on 100,000 events both forms reach the 1.5-second limit for a free connection: 220 of 625 failed before, 201 now.

**First request on a new connection**, which the pool needs after 10 idle seconds: with no network delay the new form is slower by 1.4 to 2.3 ms of about 50 (100 pairs). With 2 ms per trip it is already 7 to 11 ms faster.

**Plans** with `EXPLAIN (ANALYZE, BUFFERS)` at 198, 10,000 and 100,000 events, for 10 kinds of request: the same scans, the same rows and at most 2 more pages. The total and the time zone run once. No JIT, and the same parallel workers. A forced generic plan, as for a prepared statement, also uses the same scans on both sides.

## Tests

- `pnpm test:integration`: passes (10 s).
- Five deliberate faults, each caught, then restored: time zone from the outer row (462 rows read), inner join, no boundary check, no version check, total counted after the cursor.
- **The new cost test is as strict as the old one.** Before, each statement had one scan of the events, so 66 rows per statement and 66 per scan are the same limit; repeated scans are still multiplied. The test of one statement per request is new. Neither version limits the number of scans in a statement.
- Full check: the implementer's run is cited, because the state is the same.

## Not verified

A real network, a real deployment, and the phone app.
