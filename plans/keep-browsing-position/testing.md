# Keep browsing position testing

## Verdict

**Pass.** AC01 to AC08, AC10 and AC11 pass on the host. AC09 passes by the coordinator's device runs below, which the tester did not repeat. T01, T02 and T03 are fixed. No defect is open.

## Tested state

Base `009cb9b`, branch `fix/keep-browsing-position`, final uncommitted changes, including the new files `ui/useHeaderInView.ts`, `ui/usePullRefresh.ts` and `data/search-results.test.tsx`. Testing added one AC11 test to `SearchScreen.behavior.test.tsx` and changed no other source file. Mutations and temporary tests ran in copies under `/private/tmp`, now removed.

## Commands and results

| Command                                      | Result                                                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `CI=true mise exec -- pnpm run check`        | Exit 0. Mobile 34 suites, 214 tests; contracts 11, backend 5, website 8, root scripts 8. No timeouts |
| `CI=true mise exec -- pnpm test:integration` | Exit 0, 1 test passed                                                                                |
| 3 mutations of the final fixes               | 3 caught: no scroll to the top, a scroll on every renewal, notices frozen without rows               |

Earlier rounds covered the rest of the change with mutations, list tests with the real session provider, and requests to the local API (limit 30, 31 rejected, mixed limits on one cursor, past ranges accepted).

## Criteria

| ID         | Result | Evidence                                                                             |
| ---------- | ------ | ------------------------------------------------------------------------------------ |
| AC01-AC05  | Pass   | Full check and integration                                                           |
| AC06, AC07 | Pass   | Full check; earlier rounds for area change, failed context, refresh and return       |
| AC08       | Pass   | Full check; no load while stale or failed, one load per end reached                  |
| AC09       | Pass   | Coordinator's runs on the iPhone 17 simulator and the Android emulator (Device runs) |
| AC10       | Pass   | Host tests; the device runs found and confirmed the iOS spinner fix                  |
| AC11       | Pass   | List and Search tests, T03 rechecked; rows held position in the device runs          |

## Fixed

- **T01** (a passed date returned in a list after an area change): fixed.
- **T02** (a list used an old day after a refresh while the session was on another area): fixed.
- **T03** (notices stayed frozen after the rows disappeared without a scroll event): fixed. Without rows the notices now always update. In the same area change, Search was also blank on Android because a hidden tab keeps its scroll position; Search now goes to the top when the area changes.

The scroll to the top was checked on the host: it runs once for an area change, and not on a context renewal, a failed or missing context, going offline, loading more, a new filter or query, or opening an event. Returning to the tab or closing an event does not remount the screen or change the area, so the effect cannot run then; this rests on the code, and was not run on a device as its own check.

## Device runs compared with this evidence

Nothing in the section below contradicts the host evidence. Two points limit it: the Android measurement of rows moving when a day passes was made with `maintainVisibleContentPosition`, which the final code does not use, and the Search area change was run on Android only.

## Observations

- Not checked: on Android, a passed date can still shorten Search or a list while its tab is hidden (the new selection loads 6 events). By the same platform behaviour as T03, the screen may be blank until touched. This is inferred, not reproduced.
- Once rows return, notices stay frozen until a scroll event says the header is in view. A host test with no scroll events at all keeps an old error after recovery; on a device, touching the list or the new scroll to the top sends one.
- After a failed reload at the end of a list, the reason shows only in the header. A failing `Refresh events` there seems to do nothing.
- In Search, if the end is reached while results update, automatic loading may not start again until the list is scrolled away and back. The button still works. Read from React Native's list code, not run.
- The footer height can still change when a renewal happens while a next page is loading or after one failed.
- A date change on Discover during a pull could move the content on iOS; a list's spinner can end before its results; Event Details still turns its spinner on from code; selecting an area during a list refresh shows `CancelledError`; `gcTime: Infinity` keeps one cache entry per distinct selection.

## Device runs

By the coordinator on 2026-12-25: iPhone 17 simulator (iOS 27.3) and the Medium_Phone emulator (Android 17), development builds, local API with the demo catalog. The API ran from a script outside the repository, so that its clock could be moved, its answers delayed by 9 to 12 seconds, and its searches made to fail.

| Check                                                                                     | iPhone                          | Android                  |
| ----------------------------------------------------------------------------------------- | ------------------------------- | ------------------------ |
| List with all 58 events loaded, leave and return: 30 + 28 requested, all rows kept        | Pass                            | Pass                     |
| Rows at the same position before, during and after a slow reload, mid-list and at the end | Pass, also at the end of page 1 | Pass                     |
| The same in Search, scrolled (13 results)                                                 | Pass                            | Pass                     |
| Discover tab keeps its position                                                           | Pass                            | Pass                     |
| `Refresh events` at the end of a list                                                     | Pass                            | Not run                  |
| Pull to refresh returns to the top position                                               | Pass                            | Not run                  |
| Chosen date passes: filter removed, notice, one request for the new day                   | Pass, also while scrolled       | Pass                     |
| Range passes in part: remaining days only                                                 | Pass, in Search                 | Not run                  |
| T01 and T02 (another area in Search)                                                      | Pass                            | Not run                  |
| Failed reload while scrolled: rows stay, notice and `Try again` on scrolling up           | Pass                            | Not run                  |
| Search scrolled, area changed from Discover, reload works or fails                        | Not run                         | Pass after the fix below |

Found and fixed during these runs:

- iOS moved Discover and its lists down 60 points on every return, because the pull spinner was turned on by code.
- The `Updating results` notice moved the rows by its height, and on Android for good after the first reload.
- Search was blank on Android until touched, after it was scrolled and the area was changed from Discover. The base version has the same fault. Search now goes to the top when the area changes.

Limits: when a whole day passes and 6 events leave the top of a list, the rows move by about 3 cards on Android (D05). `maintainVisibleContentPosition` was in use for that one check, and was removed afterwards (D08). Not checked: physical devices, release builds, screen readers.

Separate from this change: on iOS, text typed by the test tool sometimes lost its second letter the first time the search field was used (`curtyard`). It needs its own investigation.

The 2 screenshots (iPhone, the chosen date has passed; Android, the chosen date has passed) were removed on 2026-12-28. They are in Git at `6771e47`, in `plans/keep-browsing-position/evidence/`.
