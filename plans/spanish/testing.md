# Spanish testing

Result on 2026-12-30, after the third round: **passed on the computer.** No fault is open: T5 is fixed, and T2 is accepted. What only a phone can show is the coordinator's part, in `devices.md`.

## State tested

- Branch `feat/spanish`, base `16129c4`, worktree `.worktrees/spanish`, everything uncommitted.
- State `3be12458c58c8a2296c43c044cb9be0ae6635ee2`; the hash command is in [implement_new_feature.md](../../implement_new_feature.md). The coordinator's full check passed on it, with 687 mobile tests, and was not repeated.
- The first round tested state `646d631cde3811ef4a40b260b1e0c4f5c4c618e7` in full. The second looked at what changed up to `4386e2b03f30e3d3c1ed1317557102d638e72f51`, and the third at what changed up to `34a723fb27034f9755cdb61d265c40a582ba6269`. After it only the smallest width of the two buttons on the event page changed (T5): with the old line put back, the hash is that one again.
- The tester used no phone, simulator, emulator, native build or database.

## Results

| ID   | Result                       | How                                                                                                                                                                                                                                                                 |
| ---- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Passed                       | First round: every text and label that the mobile tests draw was recorded and compared with `en.ts`, and none comes from elsewhere. All Spanish texts were read and compared with [texts.md](texts.md). Second round: the words React Native says itself, see below |
| AC02 | Passed                       | Every text in the code of the base was compared with `en.ts`. The only differences are sentences that were in parts and are now whole. No earlier mobile test was changed                                                                                           |
| AC03 | Passed for the choice itself | Tests for the order of languages, and the code of `expo-localization` for the regions                                                                                                                                                                               |
| AC04 | Passed on the computer       | Tests, and a search for every use of `Intl` and `localeCompare`: what is calculated or stored does not follow the language. The iPhone's "pm" becomes "p.m."                                                                                                        |
| AC05 | Passed                       | A test with Mexico City on the main screens, in an event saved in English and in a shared text                                                                                                                                                                      |
| AC06 | Passed on the computer       | The app's root starts it again, once, and only when Mireqo's own language changes                                                                                                                                                                                   |
| AC07 | Passed, with the limit T2    | A reminder in the old language is replaced under the same name at the same time, and the next opening changes nothing                                                                                                                                               |
| AC08 | Configuration passed         | Expo's resolved configuration has both languages for both systems, and `locales/es.json` has the Spanish text                                                                                                                                                       |
| AC09 | Passed                       | On an Android phone by the coordinator ([devices.md](devices.md)), at the width of 320 that D06 asks for. By calculation the tab names and the two buttons of an event also fit an iPhone of 320, 375 or more. No iPhone of 320 was seen                            |
| AC10 | Passed                       | A missing Spanish text fails the type check, and one left in English fails a test. The lint rule reports the forms found missing in the first round, and nothing in the present code                                                                                |

Backend: the demo events are in correct Spanish, and no code or test expects the old titles. The integration tests were not repeated; [implementation.md](implementation.md) records them.

## Second round

- **What the iPhone says itself.** React Native adds words of its own only for the roles radio and checkbox, and for checked, expanded and busy. Every place in the app that uses one of these goes through `ui/spoken`, except the switch in Settings, whose state the system says. Selected, disabled, header and button are also said by the system. `radio` and `checkbox` have no other effect on an iPhone, so nothing is lost without them, and a value that is no longer given is removed.
- **English and Android** get exactly the same properties as before. Making `spoken` also act in English fails 21 tests.
- **Largest text.** The new limits (1.6 and 2.2) are those already used for other titles and buttons. They also apply in English: with the largest text sizes, "Back", "Share event", "Close" and some titles are now smaller than before. Android ends at 2, so only the limit of 1.6 changes anything there.
- **Lint rule.** No false reports: comparisons, symbols, imported values and items of a list are left alone.

## Third round

The changes for R1 of the review and the fix of T4.

- **Tab names.** Drawn in the app at widths of 320, 359, 360 and 402: Spanish has 10, 10, 12 and 12, English always 14. Measured with the Mac's system font, which is close to the iPhone's, "Configuración" needs 69.4 of 70 at 320, and 81.4 of 83.75 at 375. It fits, with almost nothing to spare at 320.
- **The new test** fails for each of five planted faults: 12 or 14 on a narrow phone, 10 on every phone, and the limit moved to include 360 or to leave out 320. No test looks at the English size; it was checked in a temporary test.
- **Buttons on the event page.** With normal text they stay side by side, as before, in both languages. With larger text on a narrow screen, "Back" and "Share event" now also stand one above the other in English. No test covers this; it was checked in a temporary test before the fix of T5, and by calculation after it.
- **Lint rule.** `scripts/texts.test.mjs` passes with the case of T4.

## Fixed after the third round

**T5, low: at a width of 320 "Compartir" was broken inside the word at text sizes from 1.2 to 1.3**, because the buttons stood one above the other only above 1.3. The minimum width is now `40 + 78 * scale`, up to a scale of 1.6.

Calculated again with the Mac's system font, for widths of 320, 360, 375, 390, 393, 402, 411 and 430 and every text size from 0.8 to 3.1: no word of the two buttons is broken in either language. The least room left is 3.1, at 320 and size 1.15. The buttons stand one above the other from size 1.16 at 320, 1.42 at 360 and 1.51 at 375, and never from 390 on. Nobody has looked at this last change on a device.

## Fixed after the second round

**T4, low: a one-word default of a property was not reported by the lint rule**, such as `doneLabel = 'Done'`. The coordinator fixed it on state `877616580969bcddfe5764308b8360e9a6b3cf4b`, with a new case in `scripts/texts.test.mjs` and a full check.

Other forms that pass, and are rare enough to accept: `'Saved ' + count`, a word in an array or an object constant, `'Ended' as const`, and a function that returns a word.

## Accepted

**T2, low: a late reminder is lost when the language changes** (`apps/mobile/src/domain/reminders.ts:157`). Android can deliver a reminder late. If the language changes and Mireqo opens in those minutes, the reminder is cancelled. The coordinator accepted this: a late reminder whose text no longer fits is dropped on purpose, and the two cases cannot be told apart. It is a limit in [implementation.md](implementation.md).

T1 (lint rule) and T3 (wording) of the first round are fixed.

## Tests added by the tester

- `apps/mobile/src/test/spanish.test.tsx`: the test with Mexico City. The test of the restart uses the app's real root.
- `scripts/texts.test.mjs`: what the lint rule reports and what it leaves alone. The implementer added the forms of T1.

## Planted faults

In the first two rounds in copies outside the worktree, which are deleted. In the third in the worktree, undone, with the same hash afterwards.

- Caught: a wrong size of the tab names, a missing Spanish text, one left in English, a reminder whose text is not compared, a category or an area name as the server sends it, the restart not connected to the app, and a choice or the filter button without `spoken`.
- Not caught: a button without `spoken`, because no Spanish test looks at one while it is busy; this was checked by reading. Letting `clockFormat` or `dayFormat` follow the language, because Node gives the same numbers for both.

## Not verified here

- Formats of the real systems, the change of language and the restart, the location question, delivered reminders, layout with the largest text, and VoiceOver and TalkBack by ear.
- "Ver ubicación" still sends "Mexico City, Mexico" to Google Maps, as before. It is outside Mireqo.
- Android's own settings can keep the English name of the notification category until the next reminder is scheduled.
