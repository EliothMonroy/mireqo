# Add to calendar review

**Verdict: Successful.** R1 is resolved, the fix brings nothing new, and the work is ready for an open pull request. No filled-in or saved entry was seen on Android. The pull request must say so, and the user decides on it with the merge.

Second review, 2026-12-30, in `.worktrees/add-to-calendar`, on `main` at `67650c4`, not committed. Reviewed state: `ae6971222b1dc3feaa383440a59a896ffbd5bed5`, computed here and equal to the one in `implementation.md` and `testing.md`, so the full check was not repeated. Run here: the seven affected test files (50 tests) and the format of the changed files. All pass. No device was used.

## R1: resolved

The first review found that a whole day was sent to Android without its time zone, so in Mexico it could begin on the day before.

- **Code:** `device-calendar.ts` now sends `timeZone: 'UTC'` with a whole day on Android. The iPhone and events with a time are unchanged.
- **The way to the calendar:** `expo-calendar` 57.0.7 puts the zone into the request as `EVENT_TIMEZONE`.
- **The calendar:** I read Etar's source again (`3b7572b4`). It takes that zone, reads 9 January as the start and 10 January as the end, and takes one day off the end. That gives 9 January alone, in every phone zone.
- **Test:** the test of the Android whole day expects the zone. The tester removed the zone, and the test failed.
- **Records:** `implementation.md`, `architecture.md`, `devices.md` and the comment in the code are corrected. The first review said "8 January" for the old behavior in Mexico; the tester is right that Etar would have shown 8 and 9 January.

Still unconfirmed: what Google's calendar and others make of it. LineageOS 17.1, and Etar before November 2022, ignore the zone, so there an entry would still begin a day early in Mexico.

## Judgment for each criterion

| ID   | Judgment                                                                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | iPhone: met, saved entries were read back. **Android: open.** The right values reach the request, no entry was seen                          |
| AC02 | iPhone: met. Android: the instants and the zone are sent; no entry was seen                                                                  |
| AC03 | iPhone: met, also on Tokyo time. **Android: right in the values and in Etar's source, unconfirmed in a real calendar**                       |
| AC04 | Met. Nothing unknown is invented, and the notes say what is not known                                                                        |
| AC05 | Met. Tests cover every named case                                                                                                            |
| AC06 | Met, with limits. A double tap with the present lock was tested only in a unit test. For a swipe on iOS 17 to 26, see below                  |
| AC07 | Met. The built Android app has no calendar permission, and no question appeared on the iPhone. The configuration has not changed since       |
| AC08 | Met on the evidence in `devices.md`. Two Spanish texts changed slightly afterwards                                                           |
| AC09 | Met. The page gains only the button and its line. The full check is the implementer's, for this state; `expo install --check` passed as well |

The open parts of AC01 and AC03 are not waived here. The user authorized the work up to an open pull request and decides on them with the merge.

## Assessment

- **Code:** small, within the agreed structure, and true to Q01 to Q04 and D01 to D04. One new dependency, used in one file.
- **Changelog:** true. It names the cases without a button, that later changes do not arrive, and the new build that is needed.
- **Specs, architecture and texts:** they agree with the behavior.

## The pull request must say

1. No filled-in or saved entry was seen on Android, because the emulator's calendar asks for a Google account.
2. The day of an event with only a date is unconfirmed there, and some older calendars would begin it a day early in Mexico.
3. On iOS 17 to 26 it is not known whether a swipe can close the window. If it can, the button shows its error message until Mireqo is closed (F9 of the tester).
4. A real phone and other calendar apps were not tried.

## Optional

- **O2.** Nothing automatic notices when `blockedPermissions` leaves `app.json`. A short test of the file would.
- **O5.** No test notices when an iPhone gets a zone for a whole day (F11 of the tester).
- **O6.** `testing.md` still lists F10 as new, but `implementation.md` is already corrected.

O1 and O4 of the first review are done. O3 is point 3 above.

## Delivery

Not started. The coordinator commits, pushes and opens the pull request, and then sets M05 in `tasks.md`. Merging is the user's decision.
