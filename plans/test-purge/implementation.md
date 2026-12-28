# Test purge: implementation

Branch `task/test-purge` from `89ecffe`, worktree `.worktrees/test-purge`. No application code changes.

- **Tests:** 9 tests deleted and others trimmed, each with its reason below. Three tests check more than before: the reminder tap with a second foreign identifier, the first read of a preference that was never stored, and the links within the website.
- **Node:** 24.24.0 in `mise.toml`, `.github/workflows/static.yml`, `scripts/doctor.test.mjs` and `build.md`. Everyone needs `mise install` once.
- **CI:** Jest runs three files at a time on GitHub (`apps/mobile/jest.config.cjs`, `apps/mobile/package.json`, `build.md`).
- **CI caches:** `.github/workflows/check.yml` keeps the Jest and Prettier caches between runs. Added after the review; the full check passed again.

State of the last full check (`check --force`, passed): `2323f9dacaeecbfb2dfab5b81f2ad07cf0e7f067`, hash without Markdown as described in `implement_new_feature.md`.

## Count

| Suite     | Before | After | Difference                                                  |
| --------- | ------ | ----- | ----------------------------------------------------------- |
| Mobile    | 643    | 611   | 6 tests, 15 groups of random orders, 12 rows out, 1 row new |
| Scripts   | 49     | 48    | 1 test                                                      |
| Backend   | 17     | 17    |                                                             |
| Contracts | 12     | 12    |                                                             |
| Website   | 10     | 9     | 2 tests out, 1 new                                          |
| Together  | 731    | 697   | −34                                                         |

## Deleted tests

| Test                                                                                | Reason                                                                                                            |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `page.test.mjs`: only links are keyboard stops                                      | Checks that something removed in #50 (`tabindex`) is still gone                                                   |
| `page.test.mjs`: coverage names the exact initial geography…                        | A copy of the page's text                                                                                         |
| `saved-store.test.ts`: valid catalog IDs cannot resolve inherited…                  | The random orders use the ID `constructor` and check the same                                                     |
| `saved-store.test.ts`: a summary resave never downgrades…                           | The random orders of the saved store check the same rule                                                          |
| `reconnect.test.tsx`: … and for nothing twice                                       | The other tests of the group count the same requests                                                              |
| `recent-searches.test.ts`: recent searches and the selected area share one table…   | Tests its own fake table. Its only useful part, a phone with nothing stored, moved to `preference-sqlite.test.ts` |
| `area-preference.test.ts`: hydrates before a choice and restores the persisted area | The restart test beside it reads a stored area too                                                                |
| `discovery-filters.test.ts`: collection and category titles…                        | The list and Discover tests show the same titles                                                                  |
| `check.test.mjs`: an unchanged tree only builds again                               | The other tests of the cache fail too when the cache never answers or skips the build                             |

## Trimmed tests

| Test                                                  | What went                                                                                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `patient-get.random.test.ts`                          | 1,000 random orders → 250. Of seven faults that 1,000 find, 250 find six; `patient-get.test.ts` finds the seventh                              |
| `saved-order.test.ts`                                 | Generated lists 5 → 2. Seeds of "states hold…" 6 → 3 (9, 10 and 11; each of them finds every planted fault, 7 and 8 do not)                    |
| `EventListScreen.states.test.tsx`                     | Scopes "art" and "collection weekend" (same path as "music" and "collection today"), the dismissed sheet (tested alone), the row "larger text" |
| `patient-get.test.ts`                                 | Cancelling after each failure. The random orders do it                                                                                         |
| `reconnect`, `onboarding`, `reminders`, `nearListEnd` | Rows on the same side of the same limit as a row that stays                                                                                    |
| `SavedScreen.test.tsx`                                | Removing an event, which has its own tests                                                                                                     |
| `unit.test.ts`                                        | Two bad IDs and one bad token that take the same path as others                                                                                |
| `page.test.mjs`                                       | Copies of the page's text, and checks that things that never existed are absent (store links, a waitlist)                                      |
| `pages-workflow.test.mjs`, `worklets.test.mjs`        | The existence of `index.html`, which the page's own test reads; one unrelated package                                                          |

## Put back after testing

The tester planted about 50 faults and found cuts that lost cover. These are back as they were: the random test in `saved-refresh.test.ts`, "two answers in the same moment…", "the next page is announced…", "an invalid event link also…", the wrong date in `discovery-catalog.test.ts`, the stored `null` in `preference-list.test.ts`, the database time limits in `unit.test.ts` (found by the reviewer), the placeholder counts, the area callback in `DiscoverScreen.test.tsx`, the whole sentences about data in `AboutScreen.test.tsx`, and the first foreign identifier in `reminder-tap.test.tsx`.

## Cover that is gone on purpose

- The website's text can be changed without a failing test, also to something false, such as a store link or a wider area. The same is true of its header links, theme color and footer image. The old tests were copies of the page.
- `tabindex` may come back to the website.
- The empty list of saved events before loading may be an ordinary object. After loading this is tested.

## Time on GitHub

The whole `check` job. Before: 108 successful runs since 2026-12-24, median 97 s; the last 25 had a median of 100 s and took 75 to 135 s.

| Run on this pull request             | Job  | Mobile tests |
| ------------------------------------ | ---- | ------------ |
| Fewer tests, new Node, three workers | 88 s | 40 s         |
| The same with caches, still empty    | 68 s | 30 s         |
| The same with caches, filled         | 60 s | 23 s         |

The speed of GitHub's computers differs by tens of seconds between runs, so one run is not exact. What is left with filled caches: about 13 s of setup, 9 s of lint, 6 s of types, 1 s of format and 28 s of tests.
