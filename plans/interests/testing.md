# Interests testing

Independent tester, 2026-12-25.

**Verdict: host verification of the final state passes; no application defect found.** Device behavior is not verified and belongs to the coordinator's Android and iOS runs.

## Code state

- Base `ff2dbb75`, branch `feat/interests`, worktree `.worktrees/interests`, all changes uncommitted. Includes the changes made after the device runs.
- Non-test code: `{ git diff ff2dbb7 -- . ':!apps/mobile/src/**/*.test.*'; git ls-files --others --exclude-standard apps | grep -v '\.test\.' | xargs cat; } | shasum -a 256` → `ca0b9e57a7bf2ad2e5a80b46de61d3025d4fe200c1379b6ea1047fb11b8d8f09`.
- The tester changed only test files and this record.

## Checks

| Command (worktree root)                  | Result                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `CI=true mise exec -- pnpm run check`    | Final state: exit 0. Scripts 8, website 8, contracts 11, backend 5, mobile 40 suites / 253 tests.            |
| `mise exec -- pnpm run test:integration` | Earlier state: exit 0, 1/1. Not rerun: no backend file changed since, and the database is stopped on purpose |

Earlier runs of the previous state failed only on time limits while load was about 200–800. No timeout was changed in the repository.

`no matching events leaves the section out` no longer uses `waitFor`: it lets the request settle inside `act`, then checks that the section has gone. It passed five times alone and in the full run, and failed in a scratch copy changed so that the empty section stayed.

The integration run used the test database on 54330 and only read the development database on 54329 to prove it was unchanged, as `build.md` describes. Its first two attempts failed on a migration statement timeout under load and on a briefly missing Colima context.

## Changes after the device runs

Reviewed `DiscoverySection.tsx`, `InterestsScreen.tsx` and `EventListScreen.tsx`.

- Other sections keep their labels and states: `name` defaults to the lowercased title and the `See all` labels are built as before. The section tests still assert `See all free events`, `Retry music` and `Loading free events`; `See all events` was checked by reading the code.
- The renamed `recommendations` labels are asserted by exact name, so the tests still fail if they change.
- The growth limits for enlarged text apply to every section title, `See all` button and full-list title, not only the recommendations. This matches `implementation.md`; how it looks is for the device runs.

## Acceptance criteria

| ID   | Evidence                                                                                                                                                                                                                                                                                                                       | Verdict                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| AC01 | Selection screen: several chosen, removed, all removed (`[]` written). Route test through Discover                                                                                                                                                                                                                             | Pass                                                                                                           |
| AC02 | New `interests-restart.test.tsx`: real `AppProviders` loads stored choices after remount (SQLite replaced by memory). Broken JSON, non-arrays and unknown values are dropped. Failed read never overwrites                                                                                                                     | Pass on host; a real app restart is unverified                                                                 |
| AC03 | Preview request is exactly area, context, date and chosen categories, limit 2; one, two and four interests; changed date                                                                                                                                                                                                       | Pass. Date order comes from the API (integration tests)                                                        |
| AC04 | Changed interests, date and area, a pending load, a failed load and switching back show no other rows. Hydrating guard test                                                                                                                                                                                                    | Pass                                                                                                           |
| AC05 | No interests: no section and no search call, also while loading and without a context. No matches: section absent. Code review: the only preview mounts when the list is non-empty                                                                                                                                             | Pass                                                                                                           |
| AC06 | Full list keeps the interests through apply, reset and close; category section hidden; no chip; count excludes them; total shown. Preview and list build the request with the same functions. Invalid routes (array, repeated, unknown, empty, trailing comma, with category or collection) rejected; unusual order normalized | Pass                                                                                                           |
| AC07 | Existing Search, recent-search, list and Saved tests pass without changed expectations. `toggleCategory` is equivalent for catalog-ordered input, the only kind produced. Saved code is untouched. Only the Music section is left out, and only when Music is the sole interest                                                | Pass                                                                                                           |
| AC08 | New router test: app returns to foreground with the section and list open; both reload with the new context and the same interests. Date and area changes keep them                                                                                                                                                            | Pass. Midnight and manual refresh use the same context renewal (existing tests); not repeated with a list open |
| AC09 | Failed load and save show a notice with a working retry, on both screens; section failure has its own retry and expired context offers refresh. Slow and failing writes end with the last choice stored                                                                                                                        | Pass                                                                                                           |
| AC10 | Checkbox role, label, checked state and check mark; targets 48 or 56; theme colors; header row wraps                                                                                                                                                                                                                           | Partly verified; appearance, contrast, dark theme, enlarged text and screen readers need a device              |

`data/preference-list.ts` keeps the recent-search behavior and messages; their tests pass unchanged. The preview's `recommended` key is outside `search`, so list sizing and removal never see it.

## Tests added

- `test/interests-restart.test.tsx`: stored interests load at app start.
- `data/interests.test.ts`: serialized writes with an earlier failure; a tap during a retried load.
- `features/discover/DiscoverScreen.interests.test.tsx`: switching back and failing; all four interests.
- `test/interests-navigation.test.tsx`: foreground renewal with an open list.

## Breakage checks

Run in a scratch copy, since removed. All were caught: no hydration at start; preview under the `search` key; rows or placeholders kept across selections; no hydrating guard; filters overriding the interests; preview ignoring the date; unordered category toggle; lenient route parsing; Music section always shown; reporting a superseded write failure. Unserialized writes were caught only after the new write test was tightened.

## Observations (not defects)

- With two or fewer matches there is no `See all recommendations`, so no filtered list, as in other sections.
- While stored interests load, and during `Retry loading`, the button reads `Choose interests` and the section is absent for that moment.

## Not verified

Android and iOS runs: appearance, dark theme, enlarged text, screen readers, native Back and swipe, Discover scroll position on return, real SQLite persistence across a restart, and offline behavior with a real network.

## Device runs (coordinator)

2026-12-25, development builds with this branch's JavaScript, local API and demo data. iPhone 17 simulator (iOS 27.3) and a read-only copy of the existing `Medium_Phone` emulator (Android 17). The label, spacing and text-size changes were made during the iPhone run; the affected screens were checked again there afterwards, and Android ran the final code.

| Check                                                                                                | iOS  | Android    |
| ---------------------------------------------------------------------------------------------------- | ---- | ---------- |
| No interests: no section and no recommendation request                                               | Pass | Pass       |
| Choose several; stored in SQLite and kept after an app restart                                       | Pass | Pass       |
| `Done`, swipe or system Back returns to the same Discover position                                   | Pass | Pass       |
| Only Music: no separate Music section                                                                | Pass | Not run    |
| All removed: section gone, no request                                                                | Pass | Not run    |
| Full list: interests in the request, right total, no category filter in the sheet                    | Pass | Pass       |
| Filter combined with the interests, next page, and position after leaving and returning              | Pass | Not run    |
| Changed area and date                                                                                | Pass | Not run    |
| Failed load with retry; placeholders, never earlier rows, during a slow change                       | Pass | Not run    |
| Airplane mode: notice shown, interests still changeable (the local API stayed reachable through adb) | N/A  | Pass       |
| Dark appearance and the largest text, after a restart                                                | Pass | Pass (2.0) |
| Checkbox role and state in the accessibility tree                                                    | Pass | Pass       |

A total of 40 events for three interests on iOS matched a direct count in the database.

On Android a choice appeared 0.35 to 0.45 s after the tap, against 0.1 to 0.2 s for a filter chip, because Discover also updates underneath. This was a development build on a busy, software-rendered emulator; a release build was not measured.

Changing the text size while the app is open leaves clipped text on all of Discover until it is restarted. This is not specific to Interests and was not investigated.

Not verified: physical devices, release builds, VoiceOver and TalkBack by ear, and the other lists' titles at the largest text.
