# Discover list filters testing

## Verdict

**Pass** for the host checks: AC01–AC08 and the host-checkable parts of AC09. No defect found. Native results are not part of this pass; the coordinator adds them.

## Tested state

- Base `e21bf4b2bb23f3190bc8396e5b0def19dcf27f35`, branch `t3/discover-list-filters-implementation`, uncommitted worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-b3e65ae3-0ea7bbf248dea1b4`.
- The coordinator changed the code during testing: `listHeader: { marginBottom: 16 }` in `ui/screen-styles.ts`, used by `EventListScreen` and `SearchScreen`. The final check run and the Search comparison include it.
- `git diff | shasum` (tracked changes): `55346503f5a0f938ed1de7f3429ee50467a73f54`.
- New source files, `shasum`: `domain/list-filters.ts` `baee4eee`, `ui/FilterControls.tsx` `d1bbef95`, `ui/FilterSheet.tsx` `bcbcab80`.

## Commands and results

| Command                                       | Result                                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `CI=true mise exec -- pnpm run check` (final) | Exit 0. Scripts 8, website 8, contracts 11, backend unit 5, mobile 185 in 33 suites. All passed. |
| `mise exec -- pnpm test:integration`          | Exit 0. 1 test passed. PostgreSQL 17.5, PostGIS 3.5.2, test database on 54330 (`colima-mireqo`). |
| Search comparison with the base (see AC08)    | Both runs passed; the two dumps are byte identical.                                              |
| Four backend mutations, in a temporary copy   | The integration run failed each time, at the new equivalence assertion.                          |

Mobile tests print React `act` warnings. Temporary copies were outside the repository and are removed.

## Evidence per criterion

- **AC01 pass.** The integration check compares both endpoints for every date, with no selection, each category and each valid collection, in every seeded area. On the mobile side, every one of those 37 scopes sends the matching request when opened.
- **AC02 pass.** For all 37 scopes, chosen filters join the fixed condition, and rows match the filters shown. Real totals and paging with filters rely on the existing search integration tests, which passed.
- **AC03 pass.** In all 37 scopes, every request kept the fixed condition through a dismissed sheet (Close and `onRequestClose`), apply, each chip removal, Reset, context renewal and Clear filters. No fixed chip appeared. The sheet section is hidden (screen test).
- **AC04 pass.** The Discover date arrives as a chip and can be removed. Router tests: filters do not reach Discover, Search or another list. A list opened again starts fresh.
- **AC05 pass.** Combined filters, single removal, Reset, Clear filters and dismissed drafts.
- **AC06 pass on host.** Filters and results survive opening an event and switching to Search and Saved. Scroll position is not checked on host.
- **AC07 pass.**
  - A filter applied while a next page loads or fails takes nothing from it. The pending next page is cancelled; the earlier list returns with page one and `Load more events`.
  - Two quick filters answered out of order show only the last one, with its total.
  - A chip removed while loading shows only the remaining filter.
  - A filter applied during a refresh is requested in the new context. The old answer is not shown.
  - Switching filters during a renewal shows no rows of another filter.
  - A rejected context offers `Restart list` and keeps the filters.
  - Errors show no rows, total or empty message. Offline shows placeholders and the notice, then recovers.
  - Pages shared with Search work both ways. After a failed next page, the second reader reloads and the list can load page two, in both orders.
- **AC08 pass.** A temporary test dumped the full rendered Search tree, with flattened styles, in 12 states: start, suggestions, invalid text, results, sheet, sheet draft with calendar, filtered, empty filtered, cleared, loading, error, and offline with a context error. The dumps from the base `src` and the current `src` are identical. Existing Search tests are unchanged and pass.
- **AC09 host parts pass.** Filter button, chips and actions have at least 48 minimum height, roles, labels and selected, expanded or disabled states. Colours come from the theme. List text and chips have no font-scaling cap.

## Discover sections

No code outside the preview hook reads `['discovery', …]` cache keys. `useDiscoveryList` and `scopeDateLabel` have no remaining users. Discover screen, section and hook tests pass.

## Equivalence check strength

It compares ordered ID lists from all pages. Mutations caught: Free also matching unknown prices; "any date" including past events; the category filter dropped for Art; This Week returning only today. Limits: one clock (a Friday), and it does not compare totals.

## Defects

None.

## Observations, not defects

- A custom date that passes at midnight stays applied and is still requested, so a list can then show past events. The sheet disables Apply until a new day is chosen. This is the same as Search after its R02 fix.
- A second reader of a failed page reloads it from the first page. This comes from the shared cache.

## Tests added

- `features/discover/EventListScreen.states.test.tsx`: 51 tests (37 scopes, 6 fast sequences, 2 renewal, 3 error, offline and count, 3 shared cache).
- `test/list-filters-routes.test.tsx`: 1 router test with two different lists in turn, an event, tabs and reopening.

## Unverified

- Android and iOS behavior: appearance, dark mode, enlarged text, real touch targets, the sheet gesture, pull to refresh and scroll position.
- A real API with the mobile app; mobile tests mock the requests.
- Local midnight and app foreground through real timers. Tests changed the session context instead.

## Native run, 2026-12-24

**Verdict: pass after one fix.** The coordinator, who also reviewed the change, ran this against the local API and demo catalog, so it is not independent testing.

- Android: existing `Medium_Phone` emulator, Android 17, with its data kept.
- iOS: existing iPhone 17 simulator, iOS 27.3. It ran the current JavaScript in a development build made in September with the iOS 26.5 SDK, which has the same native dependencies. See the launch problem below.

Defect found and fixed: the event count touched the first card. Lists now use the same gap as Search. The tester's final checks include the fix.

| Check                                                                | Android                         | iOS                              |
| -------------------------------------------------------------------- | ------------------------------- | -------------------------------- |
| Category list: title, no Category section, Discover date as a chip   | Pass                            | Pass                             |
| Totals for filtered lists compared with the API                      | Pass, 7 lists                   | Pass, 2 lists                    |
| Weekend collection: no Date section, combined with Free              | Pass                            | Not run                          |
| Untitled list: name follows the date filter; four filters together   | Pass                            | Not run                          |
| Empty state and `Clear filters`; the category stays                  | Pass                            | Pass                             |
| Resetting and then dismissing the sheet with a swipe changes nothing | Not run                         | Pass                             |
| Filters or position kept after opening an event                      | Pass, position; also after tabs | Pass, filters, with a swipe back |
| Filters kept after leaving the app and returning                     | Pass                            | Not run                          |
| Discover keeps its own date; Search stays unfiltered                 | Pass                            | Pass for Discover                |
| Dark appearance and largest text                                     | Pass                            | Pass                             |

Not checked on a device: pull to refresh with filters, a custom date in a list, screen readers, physical devices and release builds.

### iOS 27 launch problem

Not caused by this change. A development build made with Xcode 27.3 stopped at launch on iOS 27.3, before loading any JavaScript. The crash report shows `UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`: apps built with the iOS 27 SDK must adopt the UIScene life cycle. The September build, made with the iOS 26.5 SDK, starts normally. [expo/expo#46664](https://github.com/expo/expo/issues/46664) describes a fix for SDK 57. It needs its own change.

### Evidence

![iOS category list with a Discover date](evidence/ios-category-with-date.jpg)
![iOS filter sheet without Category](evidence/ios-filter-sheet.jpg)
![iOS dark appearance at the largest text](evidence/ios-dark-largest-text.jpg)
![Android combined filters](evidence/android-combined-filters.jpg)
![Android empty list](evidence/android-empty.jpg)
![Android dark appearance](evidence/android-dark.jpg)
