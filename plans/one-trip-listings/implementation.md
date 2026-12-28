# One trip listings implementation

## Changes

| File                                               | Change                                                                                                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/backend/src/browsing.ts`                     | `eventPage` reads the area, page, cursor boundary and optional total in one statement; `readContext` needs no database row; new `readCursor` |
| `apps/backend/src/discovery.ts`, `search.ts`       | No transaction; the area's time zone is a subquery in the time filter                                                                        |
| `apps/backend/test/catalog-queries-integration.ts` | One statement per request; at most 66 rows per scan; next pages and a time filter added                                                      |
| `apps/backend/test/search-integration.ts`          | Bad token with an unknown area, empty last page with its total, other dataset version with and without a cursor, area missing from the table |
| `apps/backend/test/discovery-integration.ts`       | Reseeded catalog with a cursor                                                                                                               |
| `architecture.md`                                  | One sentence on the single statement                                                                                                         |

Source: 153 lines added, 123 removed (+30). The API contract is unchanged.

## Results

`trips.mjs`, 30 repeats, milliseconds as median / 95th percentile, before → after. Load 4 to 9 on 14 cores.

| Request          | Trips | No delay              | 10 ms per trip            |
| ---------------- | ----- | --------------------- | ------------------------- |
| Discovery        | 4 → 1 | 1.8 / 5.4 → 0.8 / 0.9 | 54.1 / 62.3 → 14.8 / 19.1 |
| Discovery cursor | 5 → 1 | 2.2 / 5.4 → 0.8 / 1.0 | 67.5 / 78.0 → 14.7 / 18.4 |
| Search           | 5 → 1 | 2.5 / 4.4 → 0.9 / 1.0 | 66.9 / 75.5 → 14.6 / 19.8 |
| Search cursor    | 6 → 1 | 2.7 / 8.4 → 1.0 / 1.1 | 81.2 / 89.7 → 15.3 / 20.5 |
| Search text      | 5 → 1 | 2.2 / 6.8 → 0.9 / 1.0 | 67.2 / 75.3 → 15.0 / 19.2 |

**100,000 events, no delay.** Discovery 2.2 → 1.0 and with a cursor 2.7 → 1.0. Search does not get faster: the count takes nearly all of the time. Over 10 runs of each side, mostly alternated, the median of the search medians was 62.6 before and 62.6 after (ranges 60.5 to 66.4, and 58.0 to 80.5). Three of the new runs were at 74 to 81, without a known cause; the plans are the same, including the parallel count. For a time-of-day search the execution time was 152 for the two old statements together and 150 to 153 for the new one.

Bytes from the database rise by 138 to 795 for each request, because the area is repeated on every row.

## Checks

- `compare.ts` with the unchanged code: 920 valid requests with 5,180 events, 0 differences. The status codes differ in 5 cases, all a broken database together with a bad request. During 25 reseeds, 11,644 answers were consistent, 53 refused with 400, and none mixed.
- `pnpm test:integration`: passes. On the old code the new count failed with `4 !== 1`; the other new cases passed there, so they guard existing behavior.
- `CI=true mise exec -- pnpm run check`: exit 0. State without documents: `8c25a7bfaab125ec7550bf967bbea514d3f29c5d`.

## Limits

- The 2-second statement limit now covers the count and the page together; before, each had its own. This matters only for very large areas.
- Not tested with the phone app, because responses are the same. The delay is simulated by a proxy, not a real network.
