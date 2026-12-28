# App cleanup: testing

**Result: PASS.** No defect was found in the change `HEAD~1..HEAD`. One visible change was missing from the notes; see "Differences a person can notice".

## Tested state

- Branch `codex/slop-app-cleanup`, commit `7aa1160` on the snapshot `0fe38e6`, on 2026-12-28.
- Hash without Markdown at the start: `61e95115979fa8e5c50438cd4f9620556a22e3db`, the state of the coordinator's full check.
- I changed four test files and no application code. Hash after that: `b66a2d9a50816aa39dc968e973f875b159356461`. The full check passed on this state (exit 0): mobile 65 suites and 625 tests, contracts 13, backend 8, website 8, scripts 43.

## Test changes

- Three tests passed only in the written order, because a mock stayed changed after a test: `search-catalog.test.ts`, `SavedScreen.test.tsx` and `interests-navigation.test.tsx`. Fixed. Before that, three random orders gave 2 or 3 failures each. After it, eight random orders all passed.
- One new test in `discovery-results.test.tsx`: choosing the same area again keeps its context until the new one loads. No test noticed when this was broken.

## Host tests

| Check                                                                                     | Result                                                                                                                       |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| The old tests on the new code, with small adapters for changed interfaces                 | Every failure is explained: a removed function, option or old API fallback, a state that cannot happen, or the allowed label |
| Real SQLite files: fresh install, update from `main` and from the base, and back again    | Pass, same tables, rows and states. Reading writes nothing                                                                   |
| Failed table creation, failed reads and writes, quick writes, odd stored values           | Pass, nothing lost, retry works                                                                                              |
| Old and new code side by side: stored events, order, reminders, requests, the saved store | No difference in 40,000 stored values, 60,000 requests and 1,500 random store histories                                      |
| 23 journeys through the whole app on both versions, 162 comparisons of the screen         | Same requests and stored rows. The screens differ only in the Saved chips, one Search label and styles that do not show      |
| Ten planted faults in areas with many deleted tests                                       | Nine were caught at once, the tenth by the new test                                                                          |
| Shared mocks                                                                              | They keep the real keys, errors and comparisons. The real modules have their own tests                                       |
| `event-card.ts` and its test, the conflict of the last base update                        | Read line by line and compared with the base. No fix of the base is lost                                                     |
| `architecture.md` and `build.md`                                                          | The changed sentences match the code. No rule is lost                                                                        |

## Device tests

Installed development builds, JavaScript and API of this worktree, development database. The starting data was written by the code of the old version: area, interests, appearance, recent searches, reminder choice and ten saved events. On Android the same scripted steps ran on the old version too, and positions and texts were compared.

| Check                                                      | iPhone 17, iOS 27.3                     | Medium_Phone, Android 17                |
| ---------------------------------------------------------- | --------------------------------------- | --------------------------------------- |
| Data of the old version is kept                            | Pass                                    | Pass                                    |
| Fresh start, welcome, area, interests, restart             | Pass, also a restart before the area    | Pass                                    |
| Area sheet, new area, restart                              | Pass                                    | Pass                                    |
| Saved: chips, remove, details and back                     | Pass, remove not run                    | Pass, details from Saved not opened     |
| Settings: appearance, interests, restart                   | Pass                                    | Pass                                    |
| Reminders off, on, off                                     | Pass                                    | Not run: it would ask for permission    |
| Search: keyboard, recent searches, category, date, filters | Pass                                    | Pass                                    |
| Long lists load ahead (53 and 48 events)                   | Pass                                    | Pass                                    |
| Pull to refresh                                            | Pass, Discover with the API stopped     | Pass, Discover and Saved                |
| API stopped and back: notice, retry                        | Pass                                    | Pass                                    |
| Light and dark                                             | Pass                                    | Pass                                    |
| Large text                                                 | Pass, same positions as the old version | Pass, same positions as the old version |

The app data, appearance and text size of both devices are restored and compared with the backup. On the iPhone only the network cache differs. The locks are free, my servers are stopped, and the databases still run.

## Differences a person can notice

- The three in [implementation.md](implementation.md) are confirmed.
- Not listed there: when a refresh fails and a new search has no results, the old version showed the same notice twice, each with "Try again", and one press left a notice behind. Now there is one notice, and one press on "Retry refresh" loads the events. This is better, but it is a change.

## Observations, not caused by this change

- iPhone: when the text size changes while Mireqo is open, the text on a tab that is not in view is cut off until the app restarts. Seen on Settings, and the old version does the same.
- "Refresh events" at the end of a list shows its failure only at the top of the list. The old version uses the same place.
- If another program holds the database at the same moment, the app now fails at once and offers a retry; `main` waited for up to 5 seconds. No such program exists.

## Not verified

- TalkBack and VoiceOver were not run. Names and states come from the accessibility trees.
- Real phones, tablets, landscape and release builds.
- A failed local save on a device; tested on the host only.
