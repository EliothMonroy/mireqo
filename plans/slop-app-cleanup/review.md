# App cleanup: review

**Verdict: Successful.** No finding needs a change.

## Reviewed state

- Branch `codex/slop-app-cleanup`: the difference between `HEAD~1` (`0fe38e6`) and the working tree, on 2026-12-28. That is commit `7aa1160` plus the tester's four test files and `testing.md`.
- 151 files, 2,916 lines in and 5,900 out. In `apps/mobile/src` alone: 2,621 in and 5,890 out, so 3,269 fewer.
- Hash without Markdown: `b66a2d9a50816aa39dc968e973f875b159356461`, the state of the full check in [testing.md](testing.md). I relied on that check and ran no tests or devices myself.
- The fixes in `0fe38e6` are reviewed in their own lane.
- Later the branch moved onto `dc92f97`, the final commit of `codex/slop-app-fixes`. The hash stayed the same, so the review and the full check still apply. Only Markdown files changed.

## What I checked

| Area                 | Result                                                                                                                                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stored area          | Same key and same plain text as before. A choice is refused until the stored area has been read, so it cannot be overwritten                                                                                                        |
| Shared database code | Same tables, version tables and version 1. Only `local-database.ts` opens SQLite, and one queue holds all local reads and writes, so `busy_timeout` protected nothing inside the app                                                |
| Saved store          | The removed checks could not matter: a tap or an accepted answer advances the revision, and the newest snapshot still wins. A failed read still blocks writes                                                                       |
| Saved refresh        | Only the support for an API without the batch route is gone, as decided. Limits, small batches and failure counts stay                                                                                                              |
| Event list state     | Context and day come from the query cache. The route mounts the list again for another scope, so no old scope can stay                                                                                                              |
| Search refresh       | Uses the session's refresh and error. Rows, retry and the restart rule are kept                                                                                                                                                     |
| Merged parts         | `Choice`, `ScreenTitle`, `Heading`, the Settings rows, `EventListNotices`, `EventListFooter`, `useRetainedQuery` and `preference-list` are shorter and clearer than the copies. Roles, names and states for screen readers are kept |
| `packages/contracts` | `ApiError` and `parseApiError` had no other user in apps, packages, scripts or documents                                                                                                                                            |
| Test helpers, mocks  | Easy to read. The mocks keep the real keys, errors and comparisons. Each test gets its own stores, and query clients are cleared after each test                                                                                    |
| Findings             | All 142 are in [tasks.md](tasks.md): 132 done (a few in part, with the reason) and 10 skipped. I compared the 10 reasons with the audit, and they hold                                                                              |
| Documents            | The changed passages of `architecture.md` and `build.md` match the code. No rule or case is lost                                                                                                                                    |
| Secrets              | None in the difference                                                                                                                                                                                                              |
| Visible changes      | Only the four in [implementation.md](implementation.md)                                                                                                                                                                             |

## Deleted tests and what covers them now

| Deleted                                                         | Kept                                                                                    |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| appearance: a failed save still applies                         | `interests`: a failed write keeps the choice                                            |
| appearance: a choice after a failed read wins                   | `appearance`: choices made while loading, or while loads keep failing                   |
| area: rapid writes serialize                                    | `area-preference`: the last of several choices survives a restart                       |
| area: an older failed write cannot overwrite                    | `interests`: fast taps over slow or failing writes                                      |
| area-sqlite: versioned migration                                | `preference-sqlite`: a phone that has the first version                                 |
| recent-searches: corrupt stored values                          | `preference-list`: table of unreadable text                                             |
| recent-searches-edges: oversized and invalid values             | `recent-searches`: unusable stored searches are dropped                                 |
| recent-searches-edges: changes while history loads              | `interests`: a tap made while loading                                                   |
| catalog: native transport                                       | `patient-get`: tables of failures and cancelling                                        |
| discovery-catalog: context and cancellation                     | `discovery-catalog`: full filter context, and cancelling each request                   |
| reminder-notifications: what is scheduled can be recognised     | `reminder-native`: a reminder reads back exactly                                        |
| reminders-edges: table of times                                 | `domain/reminders`: table of times, with the leap year added                            |
| reminders-edges: an event found changed on opening              | `reminders`: an event found cancelled; `domain/reminders`: only differences are changed |
| reminders: two refreshes do not overlap                         | `saved-refresh`: a second refresh waits                                                 |
| saved-refresh-edges: one request for each batch                 | `saved-refresh`: one request, and a dropped connection fails only its batch             |
| saved-refresh: removing, saving again and later batches         | `saved-refresh`: choices made while a batch is on its way                               |
| saved-refresh: older API, 4 tests                               | None: the function is removed by decision                                               |
| list-filters: what the title fixes                              | `EventListScreen.states`: 8 kinds of list                                               |
| saved-event: order                                              | `saved-order`: comparison with generated orders                                         |
| EventListScreen: a failed next page keeps the rows              | `EventListScreen.states`: a failed next page is recoverable from a shared list          |
| Search: an older response cannot replace a newer search         | `SearchScreen.behavior`: late responses are ignored                                     |
| Search: only valid searches are submitted                       | `SearchScreen.behavior`: submitted text is validated, trimmed and safe to repeat        |
| List and Search: a renewed context keeps every page             | `search-results`: a new context reloads every loaded event in one step                  |
| `list-filters-routes`, whole file                               | `list-filters-navigation`: its two own combinations moved there                         |
| SavedScreen: a refresh in flight cannot restore a removed event | `saved-store`: a stale refresh cannot resurrect a removed event                         |
| SavedScreen: a refresh that is never answered                   | `saved-refresh`: a dead server ends the refresh after two limits                        |
| EventDetails: short and long descriptions                       | `EventDetailsScreen`: a short one is whole, a long one expands and collapses            |
| onboarding: a screen recreated                                  | `onboarding`: the app keeps the launch decision when its screens are recreated          |
| reconnect: a server that was out of order                       | `reconnect`: only the section that failed is asked for, also a 503                      |
| settings-navigation: an area chosen in Settings                 | `settings-areas`: changes reach Discover and Search that are already open               |
| settings-navigation: interests and About                        | `settings-areas` for interests, `settings-navigation` for About                         |
| interests-restart                                               | `settings-restart`: stored interests survive a restart                                  |

## Remarks that need no change

- Three small things are no longer tested. The first two are recorded in [implementation.md](implementation.md): keeping two pages on a renewal is checked on the shared hook only, and a late failure of a replaced page is not checked. The third is in the audit: that a tap on Saved passes the newest snapshot. The store makes that last one harmless.
- `Notice` draws no button when it gets `onPress` without `label`, and TypeScript does not report it. All callers pass both.
- The label of "See all" in a Discover section depends on whether `emptyRecovery` is given. A comment says so.
- [implementation.md](implementation.md) named an old base and test count and missed the fourth visible change. This is corrected at delivery. Its count of 79 test findings was right in total: 73 findings and 6 bugs in tests.

## Not verified

TalkBack, VoiceOver, real phones, tablets, landscape and release builds, as in [testing.md](testing.md).

## Delivery

- Commit: one commit on `codex/slop-app-cleanup`, on top of `dc92f97`.
- Pull request: base `codex/slop-app-fixes`, stacked on PR #51, which must be merged first. The coordinator then moves this one to `main`. Its number and state are on GitHub.
- Worktree `.worktrees/slop-app-cleanup` and the branch are kept on purpose while the pull request is open.
- Not merged.
