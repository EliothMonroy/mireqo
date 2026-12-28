# App cleanup: implementation

- Base: `dc92f97` of `codex/slop-app-fixes` (PR #51). None of its fixes is undone. The work was done on earlier snapshots of that branch.
- Branch: `codex/slop-app-cleanup`, worktree `.worktrees/slop-app-cleanup`.
- Scope: the 142 audit findings of this lane, 69 about source code and 73 about tests, and 6 bugs in tests.
- Result in `apps/mobile/src`: source files 786 lines in and 1,459 out, tests and their helpers 1,864 in and 4,460 out. Together 3,269 fewer.
- Tests: 625 in 65 files at the end. PR #51 has 708.

## Part 1: source changes

69 findings: 60 done, 9 skipped. [tasks.md](tasks.md) has the reason of each skip.

### What changed

- **Local storage.** `data/local-database` opens `mireqo.db` and creates one table with its version. Preferences and saved events both use it. Both version tables stay. The `busy_timeout` setting is gone, because all local reads and writes already wait for each other.
- **Stored lists.** `data/preference-list` now reads the JSON and builds the error message for all lists. The selected area uses it too, and stays plain text on the phone.
- **Saved refresh.** Support for an API without the batch route is gone. Limits and smaller batches stay.
- **Event list** (probe-3#1). The list reads its context and day from the query cache instead of copying them into its own state. The last known day stays while the session is on another area.
- **Previews and search lists.** They share `useRetainedQuery` for kept rows, messages and the restart rule.
- **Search.** It uses the refresh and the error of the session instead of a second copy.
- **Shared parts in `ui`.** `ScreenTitle`, `Heading`, `Choice`, `screenStyles.touchTarget`, and `EventListNotices` and `EventListFooter` with one `list` prop. `EventNotice` is now `Notice` without a margin.
- **Area selection.** `LocationSelector` takes the session. `AreaSelector` is gone.
- **Removed.** The foundation screen and its test, `data/area-sqlite`, unused exports, options, theme values and needless checks. `ApiError` and `parseApiError` in `packages/contracts` had no other user.

### What a person can notice

- Upcoming and Past on Saved use the shared chip (mob-saved#13). This is the only planned change.
- Search, in two rare cases, shows another text on the same retry button. With no results and a failed refresh it says "Retry refresh", not "Try again". When the browsing date never loaded and a pull fails too, it says "Try again", not "Retry refresh".
- The message about an area that could not be saved stays until the next save ends. Before, it went away at the tap.
- Search, after a failed refresh and then a search without results, shows one notice with one button instead of the same notice twice. The tester found this one, and it was accepted.

### Changed tests

Tests changed only where the source did. The two event list files now also put the session's context in the query cache, as the real session does. With that change, all tests of `EventListScreen.states.test.tsx` pass on the old list code too. In `SearchScreen.behavior.test.tsx` one expected button text changed (the second rare case above).

## Part 2: test changes

73 findings: 72 done, 1 skipped (mob-domain-tests#10). The 6 bugs in tests are fixed too. [tasks.md](tasks.md) says which ones are done in part.

### What changed

- **Six test bugs.** Each test now fails when the behaviour it names is broken (see the faults below). The restart test of interests moved into `settings-restart.test.tsx`: Without `--forceExit`, Jest now ends by itself after that file. `reconnect.test.tsx` still keeps Jest open in the same way, as it did before; the audit did not list it, and the test script uses `--forceExit`, so checks do not wait for it. Each test of that file also passes alone.
- **Duplicates.** Five test files went, with their own cases moved to the file that stays: `interests-restart`, `list-filters-routes`, `recent-searches-edges`, `saved-refresh-edges` and `reminders-edges`. The two filter combinations that only `list-filters-routes` had are in `list-filters-navigation`.
- **Shared setup.** `test/app-harness` (one app for the navigation tests), `test/stores` (phone storage, saved store, query client), `test/search-screen`, `test/event-list-screen`, builders in `test/discovery-fixtures`, and mock files in `__mocks__` beside the modules.
- `EventListScreen.states.test.tsx` runs 8 lists instead of 37. They keep every start date and every kind of fixed condition.

Lines of tests and helpers: 4,230 out, 1,694 in. The total went from 13,354 to 10,818. Tests: 707 before, 619 after this part (69 and 64 files); with later changes of the base and the tester's new test it is 625 in 65 files. No source file changed.

### Coverage

Jest on all of the app, counting only source files (94 files):

|            | Before            | After             |
| ---------- | ----------------- | ----------------- |
| Branches   | 1267/1354 (93.6%) | 1269/1354 (93.7%) |
| Statements | 1635/1689 (96.8%) | 1635/1689 (96.8%) |
| Functions  | 572/594 (96.3%)   | 572/594 (96.3%)   |

No branch lost its coverage. The first comparison showed one loss: no test saw the refresh message of Saved go away. A test for that is added.

What coverage does not show, and only the shared code still checks:

- That a renewal keeps two loaded pages is tested on the shared hook, no longer on the Search and event list screens too.
- A late failure of a page that a new filter replaced. The late success is still tested.

### Faults tried

Ten faults, one at a time, each restored. Afterwards no source file differed from the start.

| Fault                                                  | Test that failed                                      |
| ------------------------------------------------------ | ----------------------------------------------------- |
| Taps before the saved events are ready are accepted    | `saved-store`, hydration failure blocks writes        |
| A pull on a list refreshes nothing                     | `EventListScreen`, pull to refresh                    |
| The memory of loading ahead ignores which list it is   | `EventListScreen.states`, a page dropped by a filter  |
| A chosen filter replaces the fixed condition of a list | `EventListScreen.states`, 10 tests                    |
| Rows of another filter stay on screen                  | `SearchScreen.behavior` and the states file, 16 tests |
| A renewed list forgets how many pages it had           | `search-results`, 6 tests                             |
| Two saved refreshes run at the same time               | `saved-refresh`, a second refresh waits               |
| Changes made before a stored list loads are lost       | the stored list tests, 3 tests                        |
| The reminder of an unreadable event is cancelled       | `reminders`, 2 tests                                  |
| Saved goes out of date behind an open event            | `saved-focus`, Saved behind an event it opened        |

## Checks

After part 2:

- `CI=true mise exec -- pnpm run check`: passed. Mobile: 64 suites, 619 tests, 34 s in that run. With coverage, the full app run took 60 s before and 35 to 41 s after. The Mac is shared, so the times are only a rough comparison.
- State of that check (command below): `de72d879555a51ffe8f16d3232861d02f119b8da`.
- The event list and Search files passed three more runs in a row, because waits were removed there.
- No simulator or emulator was used. The tests need no device check.

After part 1:

- `CI=true mise exec -- pnpm run check`: passed. Mobile: 69 suites, 707 tests.
- State of that check (`git ls-files -co --exclude-standard -z -- ':!*.md' | xargs -0 shasum | shasum`): `825a26c55f249f9ed10d371862d7d52786158901`. The hash depends on the order of the files: with the new files added to the index it is `ab2e7ada8faf25538c53c86df1a87c896ea23dde`.
- A temporary test on real SQLite ran the old and the new code on one database. An upgrade kept the area, interests and saved events, and the old code could still read an area written by the new code. A fresh install made the same tables as before. The test is not in the repository.
- No simulator or emulator was used.

## Needs a device

On iOS and Android:

- Update an installed app that has an area, interests, a reminder choice and saved events. Then a fresh install.
- Onboarding, the area sheet, and an area choice after a restart.
- Saved: the Upcoming and Past chips in light and dark mode, with large text and with the screen reader.
- Settings rows, switches and choices, and Interests, with large text.
- Pull to refresh on Discover, a list and Search. A list that stays open while the app returns from the background.
- Titles and section headings with large text.

On Android: the Search keyboard closes with Back and opens again with a tap. On iOS: it closes when the list is dragged.

## Notes for tests

- Area storage fakes are now a `PreferenceStorage`: `read(key)` and `write(key, value)` with the key `selected-area`.
- Session fakes have `areaProblem` in place of `persistenceError` and `retryPersistence`. Search calls the session's `refresh`, so a fake must do the work.
- Event list tests must put the context under `['discovery-context', areaId]` in the query cache.
- `data/preference-list.test.ts` holds the cases of unreadable stored text. The parse tests of each list start from a decoded list.
- `EventCard` needs `onSave`, `saved` and `saveReady`. `useEventCard` takes the answer the event came with (`EventSource`).
