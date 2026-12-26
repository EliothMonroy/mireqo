# Event reminders testing

M04, independent host verification. Base `490e81f`, branch `feat/event-reminders`, worktree `.worktrees/event-reminders`.

## Verdict

Host verification passes. No blocking defect. Three low findings are listed below. Device behavior is unverified here; see [review.md](review.md), which also has the fixes for F1 and F2.

## Tested state

- The implementer's state `cf262472f5adbec5937354882568ee0b3c1910b0` matched the worktree at the start.
- With the two test files added here, the state is `abe2f1928640141ccc26cb7be7cfba3769ee3cc5`.
- `CI=true mise exec -- pnpm run check` on that state: exit 0. Format passed; mobile 54 suites and 375 tests passed, as did the website, contracts, backend and tooling tests. The test log has React `act` warnings. Load was 28 at the start and 21 at the end.

## Tests added

| File (under `apps/mobile/src/data`) | Covers                                                                                                                                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `reminder-native.test.ts`           | The real `expo-notifications` JavaScript over fake native modules: trigger shape, read-back from the Android (`dataString`) and iOS (`data`) forms, and a kept tap handled once by the real hook                                                       |
| `reminders-edges.test.ts`           | New Year and leap-day boundaries; fast changes during slow scheduling; a removal during a run; 60 events and removals; cancelled, postponed, renamed and moved events found on opening; an unanswered permission question; no request without `turnOn` |

## Acceptance criteria

| ID   | Host result                                                                                                                                                  | Left for a device                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| AC01 | Verified: only `turnOn` asks (Saved card, switch, `Allow notifications`); only `mireqo.reminder:` identifiers are changed; no push token or server call      | When the phone's question appears                                  |
| AC02 | Verified: on, another time, off, and the stored choice after a new store                                                                                     | Restart of the installed app                                       |
| AC03 | Verified: conditions, both answers, no card for an unread or failed choice                                                                                   | Look of the card                                                   |
| AC04 | Verified with the phone in Tokyo, including after midnight, date-only, month, year and leap day. Storage and scheduling tests also pass in UTC+14 and UTC-11 | Times and date text on Hermes                                      |
| AC05 | Verified: repeated save and remove, changes during slow calls, 50 limit and refill                                                                           | Scheduled list after fast taps; unchanged on a second launch       |
| AC06 | Verified: cancelled, postponed and past get none; a changed date, title or venue replaces the reminder after a refresh; hourly limit; no overlap with a pull | One refresh against the running server                             |
| AC07 | Verified: title, day, time, venue, missing venue, demonstration mark, no relative words                                                                      | The delivered notification                                         |
| AC08 | Verified: tap before the area loads, while open, over other screens and before onboarding; once only; invalid and foreign ids ignored                        | Open, background and closed, and after a reload                    |
| AC09 | Verified: refusal, later permission, later removal, failed scheduling                                                                                        | Real refusal and recovery through the phone's settings; finding F1 |
| AC10 | Not testable here. The Android debug manifest has `RECEIVE_BOOT_COMPLETED` and no exact-alarm permission                                                     | Restart and offline delivery                                       |
| AC11 | Partly: roles, checked and disabled states, labels and 56-point rows read from the code and tests. Finding F2                                                | Screen reader, dark mode, largest text                             |
| AC12 | Verified: the About sentence matches (see the note below); no migration; earlier Settings and Saved assertions kept                                          | Existing data after the update in place                            |

## Findings

None blocks the handoff.

**F1, low (D08 does not apply on Android 13 and later).** The package reports `denied`, not `undetermined`, before the question has ever been asked: `NotificationPermissionsModule.kt` returns `DENIED` whenever notifications are not enabled. So a choice restored onto a new installation shows `Open phone settings`, not `Allow notifications`. Steps: on Android 13+, have `Event reminders` On in the stored data of an installation that never asked (a backup restore), then open Settings. The message stays true and the phone's settings do allow enabling, so recovery works. Turning the switch off and on also asks. Found by reading the native source.

**F2, low (accessibility).** The `Event reminders` switch is labelled with its title only (`SettingsScreen.tsx`, `SwitchRow`), so its visible value is not spoken. While loading, or when the choice could not be read, a screen reader hears the switch as off although the screen says `Loading…` or `Could not be loaded`. Steps: make the preference read fail, open Settings with TalkBack or VoiceOver and focus the switch. The message above it is still announced. The `Location` row includes its value in the label.

**F3, low (robustness).** `data/reminders` runs one pass at a time and has no time limit. If a native call never settles, later saves, removals and time changes are not applied until Mireqo restarts, and nothing is reported. Found by reading the code; no such hang is known.

## Notes for the reviewer

- About says that turning reminders on sends nothing new. With them on, opening Mireqo also reads the saved events that start within 7 days, at most once an hour. It is the same kind of request that the second privacy paragraph already describes, only more often.
- If a person blocks only the `Event reminders` channel in Android's settings, or turns off alerts while iOS stays authorized, the permission still reads as given and Settings shows no warning. Worth one check on Android.
- After an Android restart the package drops reminders whose time passed while the phone was off.

## Package and mock

`expo-notifications` 57.0.26 was read. The mock's names, `date` trigger type, importance `5`, default action identifier and permission fields match the package. Android sends `content.data` back as `dataString`, which the package's JavaScript parses; iOS returns `userInfo`. Title and body are returned as stored on both, so the comparison that avoids rescheduling holds. Importing the package runs its push token registration step, which does nothing without a stored registration, and Mireqo stores none.

## Native output seen

Read from the coordinator's ignored build folders, without building: the iOS entitlements file is empty; the Android debug merged manifest has `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` and the icon and color entries, no exact-alarm permission, and Firebase messaging components without a `google-services.json`.

## Faults introduced on purpose

Ten, one at a time, each restored (state hash unchanged afterwards). Nine made a test fail: `On the day` without the two-hour rule, reminders for cancelled events, dropping a late reminder, unread choice or unread saved events treated as known, no hourly limit, asking for permission while scheduling, the card with an unread choice, and an unchecked tapped id. The tenth, losing a change made during a run, passed all earlier tests because a later store message hid it; the new removal-during-a-run test fails with it.

## Commands

- `mise exec -- pnpm --filter @mireqo/mobile exec jest --runInBand <files>` for the focused runs.
- The two added files: 15 tests passed at first write; `reminders-edges.test.ts` 13 passed after the added case.
- Load averages were 25 to 90 on 14 cores during the work.
