# Current location testing

Independent verification on the host, 2026-12-29. Base `554fa0a`, branch `feat/current-location`, uncommitted. No device, Metro, native build or database was used; device results come from the coordinator's [devices.md](devices.md).

**Result: passed.** T1, T2 and T4 are fixed, no defect is open, and the accepted limits are below. M03 is done.

## Tested state

- Received: `1861783e66c6b8470148801e9d9389aacf5b1817`, the same as in [implementation.md](implementation.md).
- First round, after adding tests: `5ae70566c8482d1d235818e4353828137c936c3b`. The tester's full check passed on it, with 666 mobile tests.
- Second round: `9e83351910cdf4fee46e080ce07cceb6388ac940`, with the fixes for T1 and T2.
- **Third round, current:** `b20ed5db5e3a57374745b7db5920d9f37f0e4348`, with the fix for T4. The **coordinator** ran `mise exec -- pnpm run check` on exactly this state: passed, 671 mobile tests in 71 suites. The tester did not repeat it, and ran the four test files of this feature: 43 tests passed.

The tester changed no application code.

## Findings

**T4, low, fixed.** On the iPhone, an answer that arrived while the closed sheet slid away still changed the area, or was announced. React Native keeps the content of a sheet there until the animation has ended. `AreaSheet` now tells the selector whether it is open, and the lookup stops when that changes. The new test uses React Native's own `Modal` and fails when either half of the fix is undone. The tester's 21 temporary cases, also with that `Modal`, passed:

- Closed with `Close`, with `onRequestClose` (swipe or Android's Back) and with `closeSheets` (a tapped reminder), from Settings and from Discover. An answer inside an area, outside, or denied then changes, stores, shows and announces nothing.
- Opened again before the slide ends: the old answer is dropped, also when a new search runs, and the new search works. An old message is gone and is not spoken again.

**T1, low, fixed.** The sheet stayed open when the stored area was read again during the lookup, because the answer called the choice function of the tap. `useMyLocation` now calls the current one. The new test fails when the fix is undone.

**T2, low, fixed in code, not heard.** VoiceOver did not get the messages, because `accessibilityLiveRegion` works only on Android. `MyLocation` now announces them on iOS. The new test fails when the fix is undone. Checked with temporary tests:

- **Twice:** no. Drawing the screen again repeats nothing, and Android does not announce a second time. The same message is spoken again after a new search, as it should be.
- **Late or after leaving:** nothing after Back, after a choice by hand, or after closing a sheet. It is spoken over an event link opened during onboarding (T3).
- `Finding your area…` is still not announced on iOS. The plan asks only for the messages.

**T3, low, acceptable.** The limit about event links in `implementation.md` is real and described correctly: the interests step covers the event, and Back returns to the event and then to the area step. The area is the right one, nothing is lost, and it needs a link opened within the few seconds of a lookup during onboarding. On the iPhone a message would also be spoken over the event.

## Criteria

| ID   | Host result | Evidence                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass        | 34 places from OpenStreetMap, none wrong; 17 are inside an area, with places in both parts of Tultitlán. 9,000 random places compared with OpenStreetMap's borders: a neighbor was chosen 5 times, at most 80 meters from the border. Most other differences come from the 200 meters of D06; in the hills to Morelos the two sources differ by up to 1 km |
| AC02 | Pass        | Outside places from Naucalpan (1 km) to Tijuana (2,280 km) name an area with a rounded distance. Screen test: nothing changes until `Explore …`                                                                                                                                                                                                            |
| AC03 | Pass        | Permission is asked only in `locateDevice`, which only the button calls. The device run confirms it                                                                                                                                                                                                                                                        |
| AC04 | Pass        | Tests for each state, a rejection, no answer and the message with a working list. A rejection after the time limit is not unhandled, and no timer stays                                                                                                                                                                                                    |
| AC05 | Pass        | Onboarding, the first screen and the sheet are tested. Discover, Search and Settings use the same sheet; the tests open it from Settings, the device runs from Discover                                                                                                                                                                                    |
| AC06 | Pass        | By hand, closing in every way, Back and a second tap: a late answer changes nothing, also while the sheet slides away on the iPhone. Two taps before the button is drawn again start two lookups, and only the last one counts                                                                                                                             |
| AC07 | Pass        | The place is used only in `findArea`. New test: only the area ID is stored and sent. The About text matches the code. INEGI's service itself gives the source name, and "simplified by Mireqo" tells about the change, as INEGI's terms ask                                                                                                                |
| AC08 | Pass        | `Info.plist` has only the text for "while in use", and no background mode. The merged Android manifest has only approximate and precise location; nothing for background, foreground service or motion                                                                                                                                                     |
| AC09 | Pass        | The coordinator's full check above. Without a tap, only the button and its line are new                                                                                                                                                                                                                                                                    |

**Finder with odd values:** an accuracy of null, 0, -1 or NaN counts as unknown. An empty list of areas gives nothing, and the screen then shows no button. A huge accuracy counts every place as inside the closest area; this follows the plan.

**Accessibility:** the busy button has its own name and is marked as busy and disabled. The button is at least 48 points high, and its text grows without a limit.

## Tests added

- `area-finder.test.ts`: four places near borders from OpenStreetMap, unknown accuracy, an empty list.
- `my-location.test.tsx`: Back in onboarding during a lookup; the first screen, with what is stored and sent.
- `device-location.test.ts`: Android's own settings question stays off.

## Planted faults

All restored; the state was the same before and after. Eight in the first round:

| Fault                                       | Caught                       |
| ------------------------------------------- | ---------------------------- |
| Only the first part of an area is used      | Yes                          |
| Accuracy is ignored                         | Yes                          |
| The timer is not cleared                    | Yes                          |
| Android's settings question is allowed      | No at first; yes after a fix |
| Late answers count                          | Yes                          |
| Leaving does not stop the lookup            | Yes                          |
| A choice by hand does not stop the lookup   | Yes                          |
| Outside, the closest area is chosen at once | Yes                          |

Seven in the third round, all caught, each with one of the two screen test files: the sheet does not say that it is closed, the lookup ignores it, leaving does not stop the lookup, the fixes for T1 and T2 undone, a message announced on every draw, and Android announcing it too. The last two were missed in the second round; the new announcement tests catch them.

## Not verified

The device evidence is enough for AC03, AC08 and the main path. An approximate location now works on the iPhone simulator. Gaps:

- **An approximate location on Android** was not seen to work. It is one of the two choices offered there, so this is the most important gap.
- **`Open Settings`** opened the main page of Settings on the iPhone simulator, not Mireqo's page. A real iPhone may differ. It was not tapped on Android.
- **iPhone with location turned off.** From the code, iOS probably reports this as denied, so the message would be the one with `Open Settings`, not the one in the plan.
- The iPhone was not tried in dark mode or with large text. On devices only the sheet from Discover was used, not onboarding, Search or Settings.
- The Android run was made before the fixes for T1, T2 and T4, and no device run covers T4. The host tests do.
- VoiceOver and TalkBack by ear, a real phone, a release build, and Android without Google services.
