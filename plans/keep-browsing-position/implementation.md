# Keep browsing position implementation

Base `009cb9b`, branch `fix/keep-browsing-position`, worktree `.worktrees/keep-browsing-position`. Uncommitted. Mobile, plus one backend integration test.

## Changes

Paths are under `apps/mobile/src`.

- `data/search-results.ts`: the first page of a selection asks for as many events as the query cache holds for it (at least 6), following cursors above 30 (`getFirstSearchEvents`). Before, a new context loaded only 6.
- `domain/search-filters.ts`: `filtersInEffect` drops the passed days of a custom date. Before, the passed range was still sent to the API.
- `ui/FilterControls.tsx`: `PassedDateNotice`, used by `features/search/SearchScreen.tsx` and `features/discover/EventListScreen.tsx`. Both use only the filters in effect.
- Tests: new `data/search-results.test.tsx`; additions for the filters and both screens; `pagedSearch` in `test/discovery-fixtures.ts`. The test that expected a passed date to stay applied now expects its removal.

## Decisions within scope

- Search queries use `gcTime: Infinity`. With the default 5 minutes, the earlier rows' cache entry could be collected while reloads kept failing, and the next success would load only 6.
- A successful first page removes the unobserved entries of the same selection under other contexts. One entry per distinct selection still stays until the app process ends, and failed reloads of a selection add entries until the next success.
- A list takes `today` for its request from the session context only; labels and the sheet keep the response's date as a fallback.

## Steady height (coordinator, from the device runs)

- `ui/useHeaderInView.ts`: whether a list's header is still on screen. Both lists pass it to `EventListNotices`, which keeps its last content while the header is out of view and there are rows. Without rows it always updates, because a list that becomes empty may not send a scroll event (tester's T03).
- `ui/ListStates.tsx`: the footer keeps `Load more events` in place, disabled, while results are updated. `data/search-results.ts` derives `hasNextPage` from the rows shown, because the new query has no data yet.

## Search after an area change (coordinator, from the device runs)

- `features/search/SearchScreen.tsx` scrolls to the top when the area changes. Android keeps the scroll position of a hidden tab, so a shorter list for the new area was out of view and Search looked blank. The base version had the same fault.

## Partly passed range

Its `from` moves to today, so at that midnight the request counts as a new selection: the list shows placeholders and loads 6 events. The planner accepted this (D06).

## After review and testing

- T6 (tester's T01 and T02): a removed date does not return when the session is on another area or has no context. Search keeps the last known day with `useRetainedData`. A list stores its day beside its context and changes both together, from the session or its own refresh. Filters, labels and the sheet use that day; the response's date is a fallback before any day is known. The coordinator made the T02 change, with a test that failed before it.
- T7: `ui/usePullRefresh.ts` drives the spinner on Discover, its lists and Search, set by a pull only. `DiscoverySession.refresh` now returns its promise and joins a renewal under way. `useDiscoveryRefresh` and the session no longer have a `refreshing` flag, which nothing read; overlapping calls share one request.
- A list no longer shows the spinner while the new context's results load; the `Updating results` notice remains.
- T8: tests for sizing from the newest context and for the list title, and a 30-then-6 cursor case in `apps/backend/test/search-integration.ts`.
- `data/discovery-session.test.tsx`: two `act` calls now discard the promise from `refresh`; assertions are unchanged.

## Checks

- `CI=true mise exec -- pnpm run check`: passed. Mobile 34 suites, 214 tests; contracts 11, backend 5, website 8, root scripts 8.
- `mise exec -- pnpm test:integration`: passed, 1 test.
- No device or simulator run by the implementer.
