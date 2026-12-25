# Discover list filters plan

## Goal

A person who opens an event list from Discover (All events, a category or a collection) can narrow it with the same filters Search has, see how many events match, and remove or reset the filters. This closes D09 of [Search and filters](../search-and-filters/decisions.md).

Spec references: high-level section 6; feature specs 1, 2, 13 and 14; UI spec "event list" screens (title, filter action, active filters, count, results) and sections 24–30. Product choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Existing implementation

- `EventListScreen` (route `/events`) shows one `DiscoveryScope`: area, context, a Discover date, and at most one category or collection. It pages through `/v1/discovery/events` with `useDiscoveryList`.
- `/v1/search/events` without `q` applies the same eligibility, order and paging, supports every filter, and returns `total`. `useSearchList` already reads it.
- `SearchScreen` contains the filter button, count, chips and sheet. `FilterSheet` is in `features/search`, and features may not import each other.

## Behavior

- **What the title names is fixed.** Music fixes the category, Happening Today and This Weekend fix the date, Free Events fixes the price. A fixed condition has no chip, is not counted, and its section is left out of the sheet, so the title is always true.
- **Everything else is a filter.** A date chosen on Discover arrives as an applied date filter: counted, shown as a chip, and removable. Filters changed in a list never change Discover, Search or another list.
- The untitled list is called `All upcoming events` when any date applies and `All events` otherwise, following the current filter.
- The header shows, in order: Back to Discover, title, area with browsing date, demo notice, the `Filters` / `Filters (n)` button, removable chips, the total (`42 events`, `1 event`), and the existing notices.
- Reset clears every filter that is not fixed, including the date brought from Discover.
- The sheet behaves as in Search: edits are a draft until Apply, and dismissing discards them.
- Filters, results and scroll position survive opening an event and coming back, and switching tabs. Leaving the list discards them.
- Empty with filters: `No events match these filters.` with `Clear filters`, plus the existing way back. Empty without filters: today's message.
- While a changed filter loads, the header and chips stay and card placeholders show; rows of another filter are never shown. Loading, error, offline, stale, restart, next-page and pull-to-refresh behavior stays as it is.

## Approach

- Backend, contracts and migrations: no change to behavior. Add an integration check that, for every date with no selection, each category and each valid collection, `/v1/discovery/events` and the equivalent `/v1/search/events` request return the same event IDs in the same order in all areas.
- `domain`: a pure function that turns a `DiscoveryScope` into its fixed condition and starting filters, and one that joins fixed and chosen conditions into a request.
- `ui`: move `FilterSheet` out of `features/search`, with an optional hidden section, and extract the filter button, chips and sheet modal that both screens need. Search must look and behave as before; its existing tests should need import changes at most.
- `EventListScreen` reads `useSearchList`. Remove `useDiscoveryList` and whatever only it used. `useDiscoveryPreview` and Discover's sections keep `/v1/discovery/events`.
- Validate the route as today; no filter state in the URL. No new dependency.

## Acceptance criteria

| ID   | Criterion                                                                                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------- |
| AC01 | With no filter applied, every list shows the same events in the same order as before                                       |
| AC02 | Filters combine with the list's fixed condition; the total and every page match                                            |
| AC03 | Fixed conditions have no chip, count or sheet section, and no action can remove them                                       |
| AC04 | A Discover date arrives as a removable filter; changes in a list never affect Discover, Search or another list             |
| AC05 | Filters can be applied together, removed singly, reset and cleared from the empty state; a dismissed draft changes nothing |
| AC06 | Opening an event or changing tabs and returning keeps filters, results and position                                        |
| AC07 | Rows never appear under a different filter; existing loading, error, offline, stale and paging recovery still works        |
| AC08 | Search is unchanged                                                                                                        |
| AC09 | Controls have labels, states and 48-point targets, and work in dark appearance and enlarged text                           |

## Verification

Domain, screen and router tests, the integration check, and `CI=true mise exec -- pnpm run check`. Then Android and iOS runs against the local API, done by the coordinator on the existing devices only.
