# Add to calendar testing

Third round, 2026-12-30, on the host without devices, in `.worktrees/add-to-calendar` on `main` at `67650c4`, branch `feat/add-to-calendar`, not committed.

**Verdict: passed on the host, no blocking defect.** An event with only a date now names the zone UTC for Android, and nothing else changed. A filled-in or saved entry on Android is still unverified. The user decides on that with the merge ([decisions.md](decisions.md), "Evidence on Android"); it is not a condition for the review.

Tested state: `ae6971222b1dc3feaa383440a59a896ffbd5bed5`, the same before and after the tests and the same as in [implementation.md](implementation.md), whose full check is cited and was not repeated. Run here: the seven affected test files (50 tests), typecheck and lint of the mobile app, and the format of the changed files. All pass.

The third round looked only at the zone of a whole day. Round 2 tested the state `a9f1d585`, and its results stand, because only `data/device-calendar` and its test changed since. Results marked "round 1" were found on the state `f0a267f1`. The changes since then do not touch them.

## Criteria

| ID   | Result                           | Evidence                                                                                                                                                                           |
| ---- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | iPhone passed, Android partly    | iPhone: saved entries read from its database ([devices.md](devices.md)). Android: the right values reach the package, and its source puts each into the request. No entry was seen |
| AC02 | Passed                           | Round 1: the same instants and zone in five phone zones; saved correctly on the iPhone on Tokyo time                                                                               |
| AC03 | iPhone passed, Android on values | Round 3: 800 dates in a row in eight phone zones, always the right day in the values, and in the steps of Etar. No entry was seen on Android. See below                            |
| AC04 | Passed                           | Round 1, and the venue that could be lost (F2) is fixed                                                                                                                            |
| AC05 | Passed                           | Round 1: every named case, and iOS 16                                                                                                                                              |
| AC06 | Passed, with a limit (F9)        | F1 is fixed: tests, the source, and a run on `Medium_Phone` in devices.md. The double taps on both devices were made with the first lock; for the new one there is a unit test     |
| AC07 | Passed                           | Round 1: no calendar permission in the built APK. `app.json`, `package.json` and the lockfile were last changed before that round. iPhone: no question seen                        |
| AC08 | Passed                           | Texts read in both languages. Dark, largest text and 320 wide: devices.md only, before two Spanish texts changed slightly                                                          |
| AC09 | Passed                           | The diff adds only the button to the page. The full check is the implementer's, for this state                                                                                     |

## The whole day (round 3)

A temporary test ran `openCalendarWindow` for each date from 30 December 2026 on, 800 in a row, with the phone in Mexico City, Tijuana, Tokyo, Kiritimati, Pago Pago, Santiago, Madrid and UTC. It is deleted again.

- **Android:** always midnight UTC to the next midnight UTC, with `timeZone: 'UTC'`.
- **iPhone, as before:** start and end are both the start of that day on the phone's clock, and no zone is sent. The code before the change, still in Jest's cache, made the same two values.
- **Exact events, as before:** the same instants and the zone of the event, on both systems.
- **The package passes the zone on.** In `expo-calendar` 57.0.7, `CreateEventContract.kt` puts `timeZone` into the request as `EVENT_TIMEZONE`, next to the start, the end and the mark for a whole day.

How calendars with open source read the request, from their code and calculated for 9 January 2027. None of them was run:

| Calendar                               | Phone in Mexico City | Phone in Tokyo   |
| -------------------------------------- | -------------------- | ---------------- |
| Etar (`3b7572b4`), with the zone       | 9 January            | 9 January        |
| Etar, without the zone, as before      | 8 and 9 January      | 9 and 10 January |
| LineageOS 17.1, which ignores the zone | 8 and 9 January      | 9 and 10 January |

Etar takes the zone from the request (`CalendarEventModel`), reads the day in it (`EditEventView.setModel`), and takes one day off the end when that is midnight (`setAllDayViewsVisibility`). With the zone, all 800 dates give exactly one right day in every zone. Etar has read the zone only since a change of November 2022, so an older Etar behaves like LineageOS 17.1.

`architecture.md`, `implementation.md` and `devices.md` describe this truthfully, apart from the detail in F10.

## The new lock

- It ends after one second or at an error, whatever the phone answers. A lock that waits for the answer fails its test.
- Android stops JavaScript timers while the calendar covers Mireqo. An overdue one runs as soon as Mireqo is back (`JavaTimerManager`), so the button is not dead then.
- An error releases it at once, and the page shows its message.
- After more than one second, a second tap can only come through if the window is that slow to appear. Android would then open two windows; an iPhone would show the message on the page behind the window. Not seen, and not blocking.

## Findings

| ID  | Status               | Finding                                                                                                                                                                                                      |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F1  | Fixed                | The button could stay dead without a message                                                                                                                                                                 |
| F2  | Fixed                | A venue was lost when its name was only part of a word in the address. The demo addresses still name nothing twice                                                                                           |
| F3  | Left, as on the page | In English, events in Mexico City end with "Ciudad de México, Mexico City"                                                                                                                                   |
| F4  | Fixed in part        | "Ahí no se actualiza" is clear. "Sin hora de cierre" stays, as an approved text                                                                                                                              |
| F5  | Fixed                | "Demo · " in both languages, as agreed in Q04. The test for untranslated texts allows only this one                                                                                                          |
| F6  | Fixed                | The UI rule is in section 33, with the date. The high-level spec now names only what is still open: keeping entries up to date. Both fit Q01 to Q04                                                          |
| F7  | Open, not blocking   | No automatic test notices when `blockedPermissions` leaves `app.json`. `architecture.md` says to keep it                                                                                                     |
| F8  | Fixed                | `tasks.md` had the wrong status for M03                                                                                                                                                                      |
| F9  | Open, not blocking   | On an iPhone the button can keep failing with the message until Mireqo is closed. See below                                                                                                                  |
| F10 | New, not blocking    | `implementation.md` says that 9 January "would become 8 January" without the zone, and "the day before" on LineageOS 17.1. By the source it becomes two days, 8 and 9 January; east of UTC, 9 and 10 January |
| F11 | New, not blocking    | No test notices when an iPhone gets a zone for a whole day. The code sends none                                                                                                                              |

**F9.** The iPhone part of `expo-calendar` has its own lock (`calendarDialogDelegate`), released only by the window's own buttons. `EditEventViewController` has code for a swipe that closes the window, but nothing connects it. If the window is swiped away, or iOS ignores the request to show it, every later tap shows "This action could not be opened. Please try again.", and trying again does not help. On iOS 27 the filled-in window could not be swiped away; iOS 17 to 26 were not tried. Mireqo cannot release this lock from JavaScript. It is a fault of the package, and better than before the fix, when nothing was shown.

## Planted faults

Round 3, on temporary copies: a whole day on Android without the zone, and an exact event with the zone UTC, are both found by `device-calendar.test.ts`. A whole day on an iPhone with the zone UTC is not (F11).

Round 2, each found by a test, and each file restored and compared byte by byte:

| Fault                                    | Found by                  |
| ---------------------------------------- | ------------------------- |
| The lock waits for the answer, as before | `device-calendar.test.ts` |
| A venue is left out inside another word  | `calendar-entry.test.ts`  |
| An error does not release the lock       | `device-calendar.test.ts` |

Round 1 planted six more, all found: both kinds of whole day, an invented end, postponed events, the button while loading, and no second try after a failure.

## Not verified

- A filled-in or saved entry on Android, above all the day of an event with only a date. Google's calendar is closed, so its reading is unknown. The runs in [devices.md](devices.md) were made before the zone was added.
- A quick double tap on a device with the new lock.
- F9 on iOS 17 to 26, a real phone, and other calendar apps.

No test or application code was added or changed.
