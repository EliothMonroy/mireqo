# Settings testing

Independent tester, 2026-12-25.

**Verdict: pass.** Host verification found one low-severity defect (D1), since fixed and rechecked. The coordinator's Android and iOS runs are at the end.

## Code state

- Base `431bed1`, branch `feat/settings`, worktree `.worktrees/settings`, all changes uncommitted.
- Non-test code: `{ git diff 431bed1 -- . ':!apps/mobile/src/**/*.test.*' ':!plans'; git ls-files --others --exclude-standard apps | grep -v '\.test\.' | xargs cat; } | shasum -a 256` → `a97a01c208ea6c1161c629ff003645e716d37a74d036ddf48460530fc0f561cf`.
- The tester changed only test files and these records.
- Changed files are those the plan expects. No package, lockfile, app configuration, backend, contract or migration file changed. `architecture.md` and `changelog.md` match the code.

## Checks

| Command (worktree root)               | Result                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `CI=true mise exec -- pnpm run check` | Exit 0. Scripts 8, website 8, contracts 11, backend 5, mobile 47 suites / 275 tests           |
| Each Settings test file run alone     | All seven pass and exit without Jest's "did not exit" message (bounded at 90 seconds per run) |

The full mobile run printed `Jest did not exit one second after the test run has completed`, then ended by itself. The existing `interests-restart.test.tsx` run alone did not exit within two minutes and was stopped by its PID; this is the known leftover timer (PR #21). A first full run failed lint on a new tester test, which was fixed before the passing run.

Backend integration tests were not run: no backend file changed and no database was used.

## Defects

### D1 (low): an area chosen in Settings is dropped silently after a failed restore

- Where: `apps/mobile/src/bootstrap/AreaSheet.tsx:24-25` closes the sheet after every choice; `apps/mobile/src/data/area-preference.ts:52` ignores a choice while the stored area has not loaded.
- Reproduce: make the stored area read fail, open Settings (`Location, Could not be loaded`), tap the row and choose an area.
- Actual: the sheet closes, the row is unchanged, nothing is saved and no message follows.
- Expected: the choice takes effect, or the selector stays open with its `Retry local preferences` notice.
- Confirmed with a temporary test (sheet closed once, no selected area), since removed.
- The store behavior predates this feature. On Discover's first-run selector the selector stays open; closing it is new with the Settings sheet. Recovery is `Retry local preferences` in the selector.

Resolved by the coordinator after this run and rechecked by the tester on `311976e` (the new test fails with the old code): the sheet stays open on the message and its retry while the stored area cannot be read, and Settings shows the area's restore and save problems with `Retry local preferences` (this also covers observation 2). `test/settings-navigation.test.tsx` covers both.

## Acceptance criteria

| ID   | Evidence                                                                                                                                                                                                                                                                                                      | Verdict on host                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| AC01 | Route tests: fourth tab, opens without an area and with areas failing; Search query and Discover date kept across it                                                                                                                                                                                          | Pass                                                      |
| AC02 | New `settings-areas.test.tsx`, Discover and Search already mounted: choosing the same area only closes; a new area reaches both, the date and search words stay, saved events are not written. Selector closes without an area and offers Close. Loading, failed and no-area row texts read in code and tests | Pass except D1                                            |
| AC03 | Same test and `settings-navigation.test.tsx`: `Done` returns to Settings, the row names the choice, Recommended For You shows it. Existing tests cover return to Discover                                                                                                                                     | Pass                                                      |
| AC04 | Exactly one radio checked. Native call order follows rapid choices; late failed and successful writes never change the choice                                                                                                                                                                                 | Logic passes; repainting needs devices                    |
| AC05 | `system` sends `unspecified` after Light or Dark, and no call at a `system` launch                                                                                                                                                                                                                            | Call passes; the result needs devices                     |
| AC06 | New `settings-restart.test.tsx`, real `AppProviders`: nothing renders, then the first screen is drawn after `dark` was applied                                                                                                                                                                                | Pass on host; launch screen and real restart need devices |
| AC07 | Failed `initialize()` and failed `read()` open the app; retry keeps it mounted; choice before, during and after loading wins, also after repeated failures; unknown values follow the phone; failed saves retry                                                                                               | Pass                                                      |
| AC08 | Three privacy paragraphs equal the plan word for word (checked by script); version from `expoConfig`, `0.1.0` in `app.json`; demonstration notice present                                                                                                                                                     | Pass                                                      |
| AC09 | Rows are buttons labelled with their value and show `→`; radios have role, label, checked state and `✓`; minimum heights 56 (rows, radios) and 48 (actions, tabs, Close). See observation 1                                                                                                                   | Partly verified                                           |
| AC10 | Appearance writes only the new `appearance` key; stored interests untouched; no migration; area, recent-search and saved code unchanged                                                                                                                                                                       | Pass                                                      |

`AreaGate` compared with `431bed1`: the same selector props, the first-run selector still has no Close, and the sheet closes the same ways.

## Tests added

- `data/appearance.test.ts`: rapid choices with slow and failing writes; choices while loading and across repeated failed loads.
- `test/settings-restart.test.tsx`: real providers across a restart; local preferences that cannot be opened.
- `test/settings-areas.test.tsx`: area and interests changed in Settings reach mounted Discover and Search.

## Observations (not counted as defects)

1. `app/(tabs)/_layout.tsx:38` stops tab labels growing with the phone's text size, including the three existing tabs. It is documented in `implementation.md`; whether it meets AC09 and UI spec section 78 is a judgment for the device runs and the reviewer.
2. If saving an area chosen in Settings fails, Settings itself shows no notice; Discover, Search and the reopened selector do.
3. With no stored area and a failed area list, the row says `Could not be loaded`, not the plan's `Choose an area`. Documented by the implementer.
4. The first screen waits for the appearance read, which follows every store's database initialization.

## Not verified (device runs)

From reading React Native 0.86 and Expo Router, not from running them:

- `setColorScheme` does not notify JavaScript listeners itself; mounted screens repaint on the later native event. With `unspecified`, the value cached meanwhile can be the previous one. Check each choice on already open screens, and System default after Light and after Dark with the phone in the opposite appearance.
- The launch screen should stay until a navigator mounts, so the gate should not show an empty window. Check a cold start with the choice opposite to the phone.

Also: status bar, tab bar, the area and filter sheets, Android activity recreation and kept positions, the phone changing appearance while the app is open, real SQLite persistence, enlarged text, the `≡` glyph, VoiceOver and TalkBack (including the radios' checked state).

## Android run (coordinator, 2026-12-25)

A read-only copy of the existing `Medium_Phone` emulator (Android 17), whose changes were discarded, with the development build, this worktree's code and the local demo API.

- Each appearance from each phone appearance, `System default` after Light and after Dark, and the phone changing while the app is open: the whole screen, tab bar and status bar follow. AC04 and AC05 pass.
- Discover kept its position and the app its process when the appearance changed. The area sheet, filters, interests and About are drawn in the chosen appearance.
- Recorded cold starts with the app Dark on a light phone and Light on a dark one: the first Mireqo screen already has the chosen appearance. Before it come the system launch screen and the development launcher, which follow the phone. AC06 passes.
- Area and interests changed in Settings reached Discover and Search, already open. System Back and `Done` return to Settings. AC02 and AC03 pass.
- API unreachable at a cold start: Settings opens, the row says `Could not be loaded`, the appearance can be changed, and `Try loading areas again` recovers. AC01 passes.
- Text size 2.0: Settings and About wrap without cutting text. Tab labels keep their size, so all four fit.
- About shows version 0.1.0.
- During one run the emulator's Google Play updated WebView, and Android stopped the app (`stop com.google.android.webview due to installPackageLI`). It is not an app defect.

Not checked on Android: TalkBack, a physical device and a release build.

## iOS run (coordinator, 2026-12-26)

The existing iPhone 17 simulator (iOS 27.3), with the development build, this worktree's code and the local demo API. Mireqo's data was backed up and restored; the simulator's appearance and text size were restored.

- Each appearance from each phone appearance, `System default` after Light and after Dark, and the phone changing while the app is open: screen, tab bar and status bar follow. AC04 and AC05 pass.
- Discover kept its position. The area sheet, filter sheet, interests and About are drawn in the chosen appearance.
- Recorded cold starts with the app Dark on a light phone and Light on a dark one: the first Mireqo screen already has the chosen appearance. AC06 passes.
- Area and interests changed in Settings reached Discover and Search, already open. The back swipe and `Done` return to Settings. The choices were in SQLite afterwards. AC02 and AC03 pass.
- Largest accessibility text: Settings and About wrap without cutting text; the tab bar is unchanged. Tabs are announced as `Settings, tab, 4 of 4`.

Not checked on iOS: a cold start without the API (checked on Android), VoiceOver by ear, a physical device and a release build.
