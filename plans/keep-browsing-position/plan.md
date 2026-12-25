# Keep browsing position plan

## Goal

Two fixes for Search and Discover's event lists:

1. **Loaded pages are kept.** Returning to the app, local midnight and a manual refresh update the results without dropping the pages already loaded or the scroll position.
2. **A custom date that has passed is not applied.** Once every chosen day has passed, the date filter is removed and the screen says so. If only some days have passed, the remaining days stay applied.

This closes D10 of [Search and filters](../search-and-filters/decisions.md) and the custom date follow-up of [Discover list filters](../discover-list-filters/review.md). Spec references: feature specs 1, 2, 13 and 14 (returning to the previous context), and the guardrails in [implement_new_feature.md](../../implement_new_feature.md). Choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Cause

- `useDiscoverySession` asks for a new browsing context whenever the app becomes active, and at local midnight. The context token is part of the query key in `useSearchList`, so a new token starts a new infinite query, which loads only its first page of 6. The old pages are shown as placeholder until then, and are replaced by 6 rows.
- `remainingRange` drops passed days only inside the filter sheet's draft. The applied filters keep the passed range, and it is still sent to the API.

## Behavior

### Loaded pages

- When the context changes and the selection (area, query, filters) is the same, the first load in the new context asks for as many events as were loaded before, and replaces the rows in one step. The rows on screen stay until then, as today.
- Paging continues from there in steps of 6, with no duplicate or missing event.
- A new selection still starts with 6 events.
- If the reload fails, nothing changes from today: the earlier rows stay with the stale message and a retry. A later successful reload still brings back all of them.
- `Try again` on a loaded list must not make it grow or shrink.

### Passed custom date

- `today` is the browsing context's local date, never the device clock.
- When the whole range has passed: no date condition is sent, there is no date chip, the date is not counted in `Filters (n)`, and the sheet opens on Any date. Other filters stay. A short notice says `The date you chose has passed, so it was removed.` It goes away on the next filter change.
- When part of the range has passed: the request, chip, count and sheet use the days that remain. No notice.
- `today` stays known once it has been known. When the session's area is different, or its context is loading or has failed, a screen keeps using the last day it had, so a removed date never comes back. Filters are used as they are only before any day is known.
- The sheet's own draft keeps its present behavior when midnight passes while it is open.

### Refresh spinner

- The pull-to-refresh spinner shows only for a pull, on Discover, its event lists and Search. On iOS, turning it on for any other refresh moves the content down by 60 points for good, so returning to the app moved Discover and its lists every time (found on the iPhone 17, iOS 27.3).
- Refreshes that start another way keep their present notices.

### Steady height

- Nothing above or below the rows changes height because results are being updated, once the list's header is out of view. The header's notices stay as they were until any part of the header is visible again, and then show the current state. `Load more events` stays in place, disabled, while results are updated.
- Found on the devices: the `Updating results` notice moved the rows by its own height during each reload. On Android they stayed moved after the first one.

## Approach

- Mobile only. No backend, contract, dependency or native change.
- `data/search-results.ts`: in the query function, when the first page of a key without data is requested, look in the query cache for the same `searchIdentity` under another context, take the most recently updated one, and request that many events. The API allows at most 30 per request, so follow the cursors for more and return one combined first page, with the last cursor. If the key already has data, request the size its first page has now. Put the paging in a small function that can be tested alone, next to `getSearchEvents`.
- `domain/search-filters.ts`: a pure function that returns the filters in effect for a given `today`, using `remainingRange`. Both screens derive it while rendering, and use only the result for the request, chips, count, sheet and empty state. The notice is derived too (the stored filters have a custom date that is no longer in effect). No effect that copies state.
- Share the notice between both screens in `ui`.

## Acceptance criteria

| ID   | Criterion                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | After a context change with 2 or more loaded pages, in Search and in a list, the same number of rows is shown, in order                                             |
| AC02 | Rows never drop to 6 or to a placeholder in between, and the old rows are never mixed with new ones                                                                 |
| AC03 | More than 30 loaded events reload completely. The next page continues without duplicates or gaps                                                                    |
| AC04 | A different selection starts with 6 events. `Try again` keeps the size                                                                                              |
| AC05 | A failed reload keeps the rows with the stale message, and the next successful one restores the full size                                                           |
| AC06 | A fully passed custom date is not requested, shown or counted. Other filters stay, and the notice appears until a filter changes                                    |
| AC07 | A partly passed range uses the remaining days everywhere                                                                                                            |
| AC08 | Existing behavior otherwise holds: filters, races, offline, errors, restart, the sheet draft, and the discovery previews                                            |
| AC09 | On the iPhone 17 (iOS 27.3) and the Android emulator, leaving the app and returning to a scrolled list keeps rows and position                                      |
| AC10 | A refresh that was not pulled never shows the pull spinner on Discover, its lists or Search. A pull shows it until its refresh ends                                 |
| AC11 | With the header out of view, a slow reload does not move the rows, during it or after it, also at the end of a list. Notices are current when the header is in view |

## Verification

Tests for the pure functions and for both screens. Update the existing test that expects a passed date to stay applied. Full repository check. The coordinator does the device runs.
