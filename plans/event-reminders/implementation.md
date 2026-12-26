# Event reminders implementation

M01, M02 and M03 are implemented and pass the host checks. This is the implementer's record; later changes and the device runs are in [review.md](review.md).

Base `490e81f`, branch `feat/event-reminders`, worktree `.worktrees/event-reminders`.

## Changes (under `apps/mobile`)

| Area                                      | Files                                                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Rules                                     | `src/domain/reminders.ts`                                                                                               |
| Stored choice, scheduling, shared refresh | `src/data/reminders.ts`, `reminders-context.tsx`, `saved-refresh.ts`                                                    |
| Native adapter and tap                    | `src/data/reminder-notifications.ts`                                                                                    |
| Screens                                   | `features/settings/SettingsScreen.tsx`, `AboutScreen.tsx`, `features/saved/SavedScreen.tsx`                             |
| Wiring                                    | `bootstrap/AppProviders.tsx`, `RootNavigator.tsx`                                                                       |
| Native configuration                      | `package.json` (`expo-notifications` 57.0.26), `app.json`, `without-push.cjs`, `assets/notification-icon.png`, lockfile |
| Tests                                     | New reminder tests, `src/test/reminders-fixtures.ts`, `tokyo-environment.cjs`, the module mock in `jest.setup.cjs`      |

`architecture.md`, `build.md` and `changelog.md` are updated. The existing Settings and Saved tests only gained the new provider and new cases, and the About test the new sentence; no assertion was removed or relaxed.

The notification icon is the mark of `assets/brand/mireqo-android-adaptive-monochrome.svg`, in white, cropped to 96 × 96 with `sips`. The colour is the light theme's accent, `#93442C`.

## Behavior choices

See D07 to D11 in [decisions.md](decisions.md). Also:

- A date-only reminder reads `Saturday, Jan 3 · Time to be announced · Venue`; an event without a venue leaves it out.
- The reminder's time is also stored in its data, because iOS does not report a scheduled date back. That is how a moved event is noticed.
- A moment less than 2 seconds away counts as passed.
- A tapped reminder first returns to Discover, then opens the event, so Back goes to Discover. During onboarding it opens over the current step.
- No permission is reported while the phone's question is open, so no refusal flashes behind it.
- The near-event refresh limits each request to 15 seconds. A Saved pull that arrives during it waits and then runs.

## Checks

| Check                                                       | Result                                                                                                                                                                                       |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CI=true mise exec -- pnpm run check`                       | Exit 0. Mobile 52 suites, 359 tests passed; format, and the website, contracts, backend and tooling tests, passed                                                                            |
| `expo install --check` in `apps/mobile`                     | `Dependencies are up to date`                                                                                                                                                                |
| `expo prebuild --no-install` in a scratch copy under `/tmp` | iOS entitlements empty; no `UIBackgroundModes`; Android icon and color meta-data, color `#93442C`, icons in all five densities; no Google services file or plugin; no exact-alarm permission |
| Control: the same without `./without-push.cjs` (iOS)        | `aps-environment: development` appears, so the local plugin and its position are what remove it                                                                                              |

`POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED` come from the package's own manifest, which Gradle merges; a prebuild does not show them. The scratch copy was deleted and the worktree has no `ios` or `android` folder. The test log has React `act` warnings in the Search and event-list tests.

State covered by that check (Markdown excluded): `cf262472f5adbec5937354882568ee0b3c1910b0`. After the changes made in review, the full check passed again (exit 0; mobile 54 suites, 376 tests) on `f70260a37ab0896f0e7715dc2bc441cb26ec14e0`.

## Left for the devices (results in the review)

- A second launch leaves the scheduled reminders unchanged, on both platforms. This depends on title, text and data reading back as they were written; the tests replace the native module.
- A tap with Mireqo closed, in the background and open, and that it does not reopen after a reload.
- The permission prompt, a refusal and recovery from the phone's settings.
- The Android small icon, delivery after a restart, and that the merged manifest has the two permissions and Firebase stays inactive.
- The new rows and card with a screen reader, dark mode and the largest text.

## Known limits

- A tap while the area selector sheet is open opens the event behind the sheet.
- The hour between near-event refreshes restarts with the app, and an attempt made offline counts.
- A refresh runs on opening, not when reminders are first turned on.
- Android can deliver late, and iOS keeps a limited number of reminders (see the plan's risks).
