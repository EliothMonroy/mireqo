# App bug fixes: testing

**Result: PASS.** All four defects (D01 to D04) are fixed. No defect is open.

## Tested state

- Base `main` at `6771e47`, branch `codex/slop-app-fixes`, uncommitted, on 2026-12-28.
- Hash without Markdown: `1d625abb23dcd97bc83aa80fa64c914a64399e52`, before and after this round. No code or test was changed.
- The full check on this state is the implementer's (exit 0): mobile 70 suites and 708 tests, contracts 13, backend 8, website 8, scripts 43. It was not run again.
- This last round tested only the second fix of D02. The other results are from the two rounds before it, on earlier states of this branch.

## Defects that were fixed

| Defect                                     | Result                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01: button names on Android               | Fixed. `Refresh saved details`, `Retry refresh` and `Try again` say `Refreshing…, busy` during a refresh and have their own name before and after it. `Refresh details` has its name before and after; during it, `Loading full details` replaces the notice. |
| D02: old date after saving again           | Fixed. With cached details, a newer list gives the date for saving and for opening. The old end time is gone and the address stays. A later refresh replaces everything.                                                                                      |
| D03: failed save of an unreadable event    | Fixed. On Android it stayed counted and its row unchanged. `Retry saving` stored it, and the count went away. Its reminder was tested on the host only.                                                                                                       |
| D04: "End time not provided" while loading | Fixed on iPhone and on Android.                                                                                                                                                                                                                               |
| Details that arrive after a failed save    | Kept for the retry, on the host.                                                                                                                                                                                                                              |

## Host tests

My own cases, in temporary tests that are deleted:

- A model with the real store and the real choice of snapshots, 700 random orders for each of seven clock settings: no difference, the phone 2 seconds or 5 minutes ahead or behind the API, and clocks that jump. It mixes renewed lists, opened cards, saves, removals, failed writes, restarts and detail requests during which other things happen.
  - A removal was never undone, also when it waited for its retry.
  - A normal refresh without a change during it replaced the older details and date in every case.
  - No end time or address of another version was kept, and every stored row could be read again.
- An answer that was asked for before a newer list was saved: it adds its details and its own refresh time, and the date of the list stays. The next refresh replaces both.
- In the round before: 4,000 random sets of snapshots, dates that go from A to B and back, details for a failed save, and an unreadable row through a failed save, a retry, a removal and a restart.

Three faults in the new rule were each caught by a test: the time of the request, the store that joins an answer with the list, and the earlier preview of a card. Before that, 14 faults were caught. The two random tests in the repository (`saved-store.random.test.ts`, `reminders.random.test.ts`) were extended by the implementer and not weakened.

## Device tests

Installed development builds with this worktree's JavaScript, its API and the demo database. A local proxy made requests slow or fail and moved one event. "Round 1" was tested on the state before the last fixes and not repeated.

| Check                                                                  | iPhone 17, iOS 27.3       | Medium_Phone, Android 17     |
| ---------------------------------------------------------------------- | ------------------------- | ---------------------------- |
| Names of the refresh buttons before, during and after                  | Pass                      | Pass                         |
| Slow first load of Event Details (D04)                                 | Pass                      | Pass                         |
| Moved event with cached details (D02): `Save` on the card in Discover  | Pass                      | Pass                         |
| The same in a full list and in Search                                  | Pass                      | Not run                      |
| Its card opened instead of saved, in Discover, a list and Search       | Pass                      | Not run                      |
| Then a normal refresh, in Saved and by a pull in Event Details         | Pass, whole answer stored | Not run                      |
| Saved: button and pull refresh, page does not move                     | Pass, pull in round 1     | Pass, round 1                |
| Event Details: pull                                                    | Pass, round 1             | Pass                         |
| Event Details: opening again after a minute, no jump                   | Pass, round 1             | Pass                         |
| Removal without a connection: page stays, can be saved again           | Pass, round 1             | Pass, round 1                |
| Reminder tap with the area sheet open, then Back                       | Pass, round 1             | Pass                         |
| Reminder tap with a list and its filter sheet open, then Back          | Pass, round 1             | Pass, round 1                |
| `Explore Discover` with a list open                                    | Pass, round 1             | Pass, round 1                |
| Failed write: one notice, also with large text in dark mode            | Pass, round 1             | Pass, round 1                |
| `Retry saving` after a failed save                                     | Pass, round 1             | Pass                         |
| `Retry saving` after a failed removal, with a refresh at the same time | Pass, round 1, no refresh | Pass                         |
| Unreadable row: counted, kept, replaced by a save                      | Pass, counted and kept    | Pass                         |
| `Show more` with 205 and 320 characters                                | Pass, round 1             | Pass, 205 only at large text |
| Row stored by an earlier version is shown                              | Not run                   | Pass, round 1                |
| `Open phone settings`                                                  | Not run                   | Pass, round 1                |

Both devices got back their app data, permission, appearance and text size. The locks are free and my servers are stopped. Medium_Phone and the databases still run. In the first round, migration 005 was applied to the development database at the coordinator's request, after a dump.

## Observations, not counted as defects

- On iPhone, a tap on a Save or Remove button that ends at the edge of the tab bar did nothing (25 points above the bar, three times). After a short scroll it worked. This change does not touch the tab bar; `main` was not tested.
- The documented clock limit was reproduced on the host with 5 minutes of difference, in both directions. When the API is ahead, Event Details can also go back to the date of an earlier list once the difference has passed. The next refresh repairs it.
- After a moved date, a joined event says "End time not provided" until its details are refreshed, because the old end time was dropped.
- With the keyboard open in Search, the keyboard covers the storage notice on both platforms. I could not cause a failure while it was open.
- When an event link started the app and a reminder is tapped later, that event stays behind Discover. `main` does the same.
- At the largest text used, the notice takes about half of the screen.

## Not verified

- TalkBack and VoiceOver were not run. Names and states were read from the accessibility trees.
- Real phones, tablets, landscape and release builds.
- Midnight, failed images and the calendar on a device; the host tests cover them.
