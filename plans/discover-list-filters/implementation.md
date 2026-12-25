# Discover list filters implementation

Base: `e21bf4b2bb23f3190bc8396e5b0def19dcf27f35`. Branch: `t3/discover-list-filters-implementation`. Worktree: `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-b3e65ae3-0ea7bbf248dea1b4`. Nothing is committed. The branch was prepared before this work, so it does not use the `codex/` prefix.

The copies of `plan.md`, `decisions.md` and `tasks.md` here are now authoritative. Prettier changed only their table padding, because `pnpm check` failed on the originals.

## What changed

- `EventListScreen` reads `useSearchList`. It has the filter button, chips, total, sheet and the two empty states. The area line no longer shows the date label; the title, chip and browsing date carry it.
- `domain/list-filters.ts` (new) builds the fixed condition, the starting filters and the request.
- `FilterSheet` moved from `features/search` to `ui` and can hide one section. `ui/FilterControls.tsx` (new) holds the button, chips, modal and sheet state for Search and lists.
- `scopeTitle` takes an optional "any date applies" flag.
- Removed: `useDiscoveryList`, `scopeDateLabel`, `dateLabel`, and the kind argument of `discoveryKey`.
- The backend integration test compares the two endpoints for every date, category and valid collection in every area. No backend, contract or migration change.
- `architecture.md` and `build.md` describe the new data path.

## Changed existing tests

- `EventListScreen.test.tsx`: rewritten, because the list now reads search. The placeholder, paging and refresh test is kept.
- `discovery-results.test.tsx`: removed the `useDiscoveryList` test; its paging failure and retry case is now in the screen test. The "no old filter content" test now uses `useDiscoveryPreview`.
- `discovery-catalog.test.ts`: `discoveryKey` has no kind, so the preview-against-list assertion is gone.
- `discovery-filters.test.ts`: removed the `scopeDateLabel` test; added two `scopeTitle` cases.
- Search tests and `search-navigation.test.tsx` are unchanged.

## Checks

- `CI=true mise exec -- pnpm run check`: exit 0. Tests: scripts 8, website 8, contracts 11, backend unit 5, mobile 133 in 31 suites.
- `mise exec -- pnpm test:integration` (test database on 54330): 1 test passed. It needed `pnpm --filter @mireqo/contracts build` first in this fresh worktree.
- The new screen, router and domain tests failed before the implementation. The integration check passed from the start, as expected for unchanged backend behavior.
- Mobile tests print React `act` warnings from `VirtualizedList`; the unchanged Search tests print them too.

## Notes for the tester

- A list with no query and the same criteria as a Search request shares its cached pages. A list can therefore open with more than one page already loaded, still from the first event.
- To leave a list for another tab and come back in a router test, press the tab. Navigating to `/` closes the list.
- On devices, check: the sheet over each kind of list, the hidden section, chips and the total at large text and in dark appearance, scroll position after opening an event, and pull to refresh with filters applied.

## Not verified

No Android or iOS run. AC09 appearance, touch targets and enlarged text are unverified natively; the controls reuse Search's components.
