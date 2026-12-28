# Test purge: testing

**Verdict: passed.** The first round found six cuts that lost cover for a real fault. They were put back, and each fault is caught again.

## Tested state

Branch `task/test-purge`, base `89ecffe`, uncommitted. Hash without Markdown: `e5f095fc6c516cab4f8f1fa570abd3a1e96b0d14`, before and after testing. Node 24.24.0 on macOS, without a device, native build or database.

| Check                                             | Result                                                                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `pnpm run check --force`                          | Passed on this hash, run by the implementer. Not repeated                                                        |
| `pnpm run format:check` on the final records      | Passed, run by the tester                                                                                        |
| All mobile tests                                  | 611 passed, run by the tester                                                                                    |
| Application code                                  | No change                                                                                                        |
| Good tests                                        | All are still there. No changed line is inside one of them                                                       |
| Node 24.20.0                                      | Not left in any tracked file outside `plans/` and `changelog.md`                                                 |
| Jest workers                                      | 1 without `GITHUB_ACTIONS`, 3 with `GITHUB_ACTIONS=true`. Read from the configuration, not seen on GitHub itself |
| Coverage of the mobile app, old and present tests | The same: 1822 of 1874 statements, 1320 of 1402 branches. No single statement or branch is lost                  |

## Found and put back

| ID  | What was cut                                              | What was wrong                                                                                              |
| --- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| D01 | Random test in `saved-refresh.test.ts`                    | Nothing else noticed that a stored event leaves the screen when the details after it cannot be stored       |
| D02 | `demo:coacalco:01` in `reminder-tap.test.tsx`             | The new identifier alone missed one way to open an event from another notification. Both rows are there now |
| D03 | Wrong date in `discovery-catalog.test.ts`                 | Nothing else noticed that the app does not validate the context                                             |
| D04 | Invalid event link in `onboarding.test.tsx`               | Its button has its own code, which nothing else pressed before onboarding                                   |
| D05 | "Two answers in the same moment" in `patient-get.test.ts` | It can fail: when both guards are missing                                                                   |
| D06 | Placeholder counts in `DiscoverScreen.test.tsx`           | `ui-spec.md` section 58 asks for these placeholders                                                         |
| D07 | Not a cut: format of `tasks.md`                           | Stopped the full check. Fixed                                                                               |

The stored `null` in `preference-list.test.ts` and "the next page is announced" in Search were put back too.

## Planted faults

Each fault was planted in the source, tested with the old test from `89ecffe` and the present tests, and taken out again. The faults marked "put back" and the `slice` fault were planted again in the present state. The others ran in the first round or, for the last five rows, in the present state. "No" for mobile means that all tests that depend on the file passed. For one guard of the request, only the two `patient-get` test files were run.

| Fault                                                      | Old test | Now    | By which test now                                                        |
| ---------------------------------------------------------- | -------- | ------ | ------------------------------------------------------------------------ |
| Saved store: only current writes are confirmed (D01)       | Yes      | Yes    | any order of taps, batches… (put back)                                   |
| Saved store: `{}` for all entries                          | Yes      | Yes    | `saved-store.random.test.ts`                                             |
| Saved store: `{}` before loading only                      | Yes      | **No** |                                                                          |
| Saved store: saving again forgets known details            | Yes      | Yes    | `saved-store.random.test.ts`                                             |
| Reminder tap: no prefix check, `replace` (D02)             | Yes      | Yes    | another notification opens nothing (put back)                            |
| Reminder tap: no prefix check, `slice`                     | No       | Yes    | a prefix as long as ours opens nothing (new row)                         |
| Context answer is not validated (D03)                      | Yes      | Yes    | validates effective context and area… (put back)                         |
| Invalid link goes to `/` before onboarding (D04)           | Yes      | Yes    | an invalid event link also leads to Welcome (put back)                   |
| Invalid link: button does nothing                          | Yes      | Yes    | `event-route.test.tsx`                                                   |
| Any event link goes to `/` before onboarding               | Yes      | Yes    | an event link opens before onboarding                                    |
| Tabs open before onboarding                                | Yes      | Yes    | a first launch, and ten more                                             |
| Request: both guards removed (D05)                         | Yes      | Yes    | two answers in the same moment… (put back)                               |
| Request: one guard removed, either one                     | No       | No     |                                                                          |
| Request: cancelling is lost after a failure                | Yes      | Yes    | `patient-get.random.test.ts`                                             |
| Request: headers of the repeat already win                 | Yes      | Yes    | the repeat wins only with a complete answer                              |
| Request: five other faults for 1,000 and 250 orders        | Yes      | Yes    | `patient-get.random.test.ts`                                             |
| Request: two more faults, run with the random orders only  | No       | No     | Not run with `patient-get.test.ts`                                       |
| Placeholder card without title and metadata (D06)          | Yes      | Yes    | initial context loading… (put back)                                      |
| Shared footer does not announce the next page              | Yes      | Yes    | `EventListScreen.test.tsx`, `EventListScreen.states.test.tsx`            |
| Search does not pass on that the next page loads           | Yes      | Yes    | the next page is announced while it loads (put back)                     |
| Areas asked for twice                                      | Yes      | Yes    | a launch, whichever is answered first, and more                          |
| Context asked for twice                                    | Yes      | Yes    | a launch, 29 seconds away, and more                                      |
| Context asked for only after the areas                     | Yes      | Yes    | whichever is answered first, and more                                    |
| Closing the filter sheet applies the draft                 | Yes      | Yes    | every dismissal discards the draft                                       |
| System back does not close the sheet                       | No       | Yes    | every dismissal discards the draft                                       |
| Weekend collection loses its fixed date                    | Yes      | Yes    | This Weekend is named and offers no section                              |
| Title: category ignored                                    | Yes      | Yes    | Art is named and offers no section                                       |
| Title: "All events" and "All upcoming events" swapped      | Yes      | Yes    | `DiscoverScreen.test.tsx`, `EventListScreen.states.test.tsx`             |
| Title: wrong name for "Free Events"                        | Yes      | Yes    | `DiscoverScreen.test.tsx`, `EventListScreen.test.tsx`                    |
| Saved: removing does nothing                               | Yes      | Yes    | a change draws only the cards it affects                                 |
| About: a paragraph is missing                              | Yes      | Yes    | `AboutScreen.test.tsx`                                                   |
| Preference: written again after each read                  | Yes      | Yes    | `onboarding.test.tsx` and others, not the restart test beside it         |
| Preference: not marked as loading at first                 | Yes      | Yes    | `onboarding.test.tsx` and others, not the restart test beside it         |
| Preference: a stored `null` is an error                    | Yes      | Yes    | stored "null" is read as [] (put back)                                   |
| Recent searches under the key of the area                  | Yes      | Yes    | `recent-searches.test.ts`                                                |
| Nothing stored under a key is an error                     | Yes      | Yes    | `preference-sqlite.test.ts`                                              |
| Next page is not loaded at the very end                    | Yes      | Yes    | a short list pushed up past its end                                      |
| Order and states of saved events: eight faults             | Yes      | Yes    | `saved-order.test.ts`                                                    |
| Order: no `~` after an unknown end                         | No       | No     |                                                                          |
| `check.mjs`: a pass is never used again                    | Yes      | Yes    | a changed file, a document change, a failure, `--force`                  |
| `check.mjs`: build is skipped too                          | Yes      | Yes    | a changed file, a failure, `--force`                                     |
| `check.mjs`: its records are in the tree                   | Yes      | Yes    | a changed file, a document change, a failure, `--force`                  |
| Backend: `statement_timeout` of 200 seconds                | Yes      | Yes    | the API and worker give up on a slow database, put back after the review |
| Website: store link                                        | Yes      | **No** |                                                                          |
| Website: covers "all of Estado de México"                  | Yes      | **No** |                                                                          |
| Website: `tabindex` on a heading                           | Yes      | **No** |                                                                          |
| Website: wrong image in the footer                         | Yes      | **No** |                                                                          |
| Website: a link without a target, and `href="#"`           | Yes      | Yes    | every link within the page has a target                                  |
| Backend: connection limit or `query_timeout` of minutes    | Not run  | Yes    | the same test                                                            |
| Website: no links in the header                            | Yes      | **No** |                                                                          |
| Website: another theme color                               | Yes      | **No** |                                                                          |
| About: the sentence about event pictures is missing        | Yes      | Yes    | the old `AboutScreen.test.tsx`, put back                                 |
| Discover: resetting the date also opens the choice of area | Yes      | Yes    | the old `DiscoverScreen.test.tsx`, put back                              |

These cuts were checked by reading only: `reminders`, the 8-hour row of `reconnect`, the row "larger text", the bad IDs and the bad token, `index.html` and the unrelated package. Their reasons are true.

## Measured by the implementer

Not repeated by the tester.

| Measurement                             | Result                                                             |
| --------------------------------------- | ------------------------------------------------------------------ |
| 10 full local runs before, Node 24.20.0 | 731 tests, median 39.5 s, one of ten crashed in Node with exit 139 |
| 10 full local runs after, Node 24.24.0  | 696 tests, median 35.0 s, all passed                               |
| 20 runs with three Jest workers         | Median 15.7 s, all passed                                          |
| Integration tests on Node 24.24.0       | 3 of 3 passed                                                      |

## After the test

The coordinator put three more things back after this verdict and changed the rows above for them: `AboutScreen.test.tsx`, `DiscoverScreen.test.tsx` and the test of the database time limits. They have their old content, which caught these faults. The full check passed again on `2c1d340836e3b5b0e09e416c90482ce3f40acda0`.
