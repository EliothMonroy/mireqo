# Search and filters plan

## Goal

A person can open a Search tab, find events by keyword in their selected area, narrow them with several filters at once, and save or open results. Delivered as two pull requests: the backend search API first, then the mobile Search tab.

Spec references: high-level sections 5, 6, 14 and 18; feature specs 2, 12, 13 and 14; UI spec sections 3, 4, 19–30, 63–67 and 82. Product choices are recorded in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Existing implementation

- `GET /v1/discovery/context` issues a signed 24-hour browsing context. `GET /v1/discovery/events` filters by one date shortcut plus one category or collection, with context-bound signed cursors. Both stay unchanged.
- Mobile has Discover and Saved tabs, a shared `/event` route above the tabs, a session provider that owns area and context, and a SQLite key/value preference table.
- Events have no coordinates and the app does not read device location.

## Part 1: search API

Additive `GET /v1/search/events`, with schemas in `packages/contracts/src/search.ts`.

| Parameter         | Rule                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| `areaId`          | Required, same bounds as discovery                                                                        |
| `context`         | Required signed discovery context token, validated exactly as discovery does                              |
| `q`               | Optional, at most 80 characters. When present it must contain at least 2 letters or digits, otherwise 400 |
| `date`            | `any` (default), `today`, `tomorrow`, `weekend`, `week`, `next-week`, `custom`                            |
| `from`, `to`      | Required together for `custom`, rejected otherwise. Valid calendar dates, `from` ≤ `to`, at most 366 days |
| `category`        | Repeatable; any of the existing category IDs, unique. Matches events in any selected category             |
| `price`           | `any` (default), `free`, `paid`                                                                           |
| `time`            | `any` (default), `morning`, `afternoon`, `evening`, `night`                                               |
| `limit`, `cursor` | Same bounds as discovery                                                                                  |

Response: `area`, `items`, `nextCursor`, `demo`, `context`, `total` (count of all matches, independent of page) and `query` (normalized echo of `q` and every filter, categories in a stable order) so the client can verify that a response belongs to its request.

Semantics:

- All supplied conditions combine with AND, in SQL, before pagination and counting.
- Text matching ignores case and accents. Punctuation separates words. Every query word must match the start of a word in the title, venue, neighborhood, category or description, so `art` matches `Art` and `artists` but not `party`. User input can never act as a pattern.
- `any` date uses discovery's default eligibility: past exact starts are excluded, date-only events last through their day, unannounced dates come last. Every other date value covers complete local days in the area's time zone and excludes unannounced dates. `next-week` is the Monday to Sunday after the current week.
- `free` means an explicit free price. `paid` means a known fixed, starting-at or range price. Unknown prices match neither.
- Time of day uses the local start: morning 05:00–11:59, afternoon 12:00–17:59, evening 18:00–21:59, night 22:00–04:59. Events without an exact time match only `any`.
- Order is `order_key`, then ID, as in discovery. Cursors bind the context and the complete normalized query; reuse with any other query, area or context returns 400.
- Errors reuse the current contract: 400 invalid request, 404 unknown area, 503 catalog unavailable.

Reuse the existing signing secret, context validation, date ranges and eligibility rather than copying them; extracting them from `discovery.ts` is in scope when behavior is unchanged. No migration or new dependency is expected. If PostgreSQL built-ins cannot provide accent-insensitive matching, return to the planner.

## Part 2: mobile Search tab

- Add Search between Discover and Saved. Without a selected area, offer the existing area selection.
- Default state: search field, recent searches with individual removal and Clear all, and category shortcuts. A shortcut applies that category as a filter.
- While typing, offer suggestions drawn only from recent searches and categories, visibly distinct from results. A search runs on submit. Queries with fewer than two letters or digits do not run and explain why.
- Results: area control, `Filters (n)`, removable active-filter chips, total count, shared event cards, and continuous loading of further pages.
- Filter sheet: date (including next week and a custom day or range), multiple categories, price and time of day. Edits stay in a draft until Apply; dismissing discards them. Reset returns the draft to defaults. Apply and Reset stay reachable while content scrolls.
- The area is shared with Discover. Search filters are not: they never change Discover, and Discover's date never changes Search.
- Query, applied filters, results and scroll position survive opening an event and switching tabs. They do not persist across an app restart. Recent searches do.
- Loading, empty, error, offline, stale-context and failed-next-page states follow the existing event list behavior. The empty state names the query and offers Clear filters and Search again.

## Architecture

Search lives in `features/search` and does not import another feature. Connected event-card behavior now inside `features/discover/DiscoveryParts.tsx` moves behind a shared data hook and shared UI where both features need it. Pure filter rules live in `domain`. Query keys contain every result-affecting input. Recent searches reuse the existing preference table through the shared local-data layer. The calendar is a small shared component with no native dependency.

## Acceptance criteria

| ID   | Criterion                                                                                                              | Part |
| ---- | ---------------------------------------------------------------------------------------------------------------------- | ---- |
| AC01 | Keyword matching follows the rules above, including accents, multiple words, punctuation and pattern characters        | 1    |
| AC02 | Every filter, alone and combined, returns correct rows and a correct `total` across all pages without gaps or repeats  | 1    |
| AC03 | Invalid parameters, contexts and cursors are rejected with the existing error contract; OpenAPI documents the endpoint | 1    |
| AC04 | Existing endpoints and their responses are unchanged                                                                   | 1    |
| AC05 | A person can submit, clear and repeat searches, and manage recent searches that survive a restart                      | 2    |
| AC06 | Several filters can be applied, seen, removed individually and reset; dismissed drafts change nothing                  | 2    |
| AC07 | Results open details and save consistently; returning restores query, filters and position                             | 2    |
| AC08 | Search and Discover filters stay independent while the area stays shared                                               | 2    |
| AC09 | Older responses never replace newer results; every state offers a recovery action                                      | 2    |
| AC10 | Controls have labels, selected states and 48-point targets, and work in dark appearance and enlarged text              | 2    |

## Verification

Part 1: contract and unit tests for validation, ranges and boundaries, plus real PostgreSQL integration tests for matching, combined filters, totals, pagination, errors and unchanged discovery behavior. Part 2: domain, storage, hook and screen tests, plus Android and iOS runs against the local API. `pnpm check` passes for both.
