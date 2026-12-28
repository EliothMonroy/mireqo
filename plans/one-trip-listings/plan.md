# One trip listings plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

**Goal:** `/v1/discovery/events` and `/v1/search/events` each answer with one database statement instead of 4 to 6 (begin, area, [count], [cursor boundary], page, commit). One statement is its own snapshot, so the repeatable-read transaction goes away.

**Baseline given (trips):** discovery 4, with cursor 5; search 5, with cursor 6. At 10 ms per trip: 58/73 ms and 71/88 ms. An independent skeptic left a working prototype to judge and simplify.

## Constraints

- Check locally in this order: demo guard 503, filter validity 400, area not in `areaIds` 404, token 400, cursor signature and identity 400. Then query. No row is 404; a different `dataset_version` or a missing boundary row is 400.
- Keep the literal `area_id = $1` inside the lateral subquery, so that the (area_id, order_key, id) index is used. Limit inside it, and order again outside by order_key, id.
- LEFT join, so an empty page still returns the area; its null event columns become `items: []`. A search page with no rows must still give the right total.
- The count uses the filter without the cursor condition. The boundary check uses the full filter.
- No shared CTE and no `count(*) over ()`.
- The search time filter needs the area's time zone inside the statement.
- `verifyQueryCost`: change "66 rows per statement" to "no single scan of catalog_events reads more than 66 rows". Do not just raise the total.
- Add tests: number of statements per request, changed dataset version with a cursor, empty page, unknown area with a bad token.
- Accepted difference: with a broken database and a bad request the answer is now 400/404 instead of 503.
- Understandable code; net line count near neutral. `ready()` in `database.ts` belongs to another agent.

## Measurements

The coordinator's `trips.mjs` at 0 and 10 ms with 0 extra events, and at 0 ms with 100000 events; `compare.ts` against the unchanged code.
