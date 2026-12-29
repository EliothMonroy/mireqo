# Launch screen testing

Independent checks of task M02, done on 2026-12-28 on the computer only. No simulator, emulator or native build was used. The coordinator adds AC02 and AC03 under [Devices](#devices).

- Worktree `.worktrees/launch-screen`, branch `feat/launch-screen`, base `cd8d7ac`, changes not committed.
- State received: `8abb84c18eff4b94d62308685eb830f65b15a1ff`, the same as in [implementation.md](implementation.md).
- State tested at the end: `cd265fd4459e210feefe76c70abbc4470607f57a`. The only difference is one more test in `apps/mobile/src/test/launch-screen.test.tsx`. No app code or native input differs, so native builds of the first state remain valid.

## Results

| Criterion  | Result                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------- |
| AC01       | Pass                                                                                          |
| AC02, AC03 | Pass on the devices, see [Devices](#devices)                                                  |
| AC04       | Pass on the computer, with stand-ins for the phone's launch screen, storage and event catalog |
| AC05       | Pass                                                                                          |
| AC06       | Pass; stored data was compared on both devices                                                |

No defect was found in the app code.

## AC01: images and colors

The generated projects in `apps/mobile/ios` and `apps/mobile/android` were only read.

- All 16 images (light and dark, three sizes on iOS, five on Android) were compared, pixel by pixel, with the brand file made smaller. They match; the only differences are at the edges, from the resizing. Compared with the other brand file they clearly differ, so light and dark are not swapped.
- The colors are `#F7F3EB` in light and `#1E211E` in dark on both platforms, the same as the screen backgrounds in `src/ui/theme.ts`.
- The "m" is about 120 points wide and centered. Its farthest point is 74.5 points from the center; Android's circle has a radius of 96.

## AC04: leaving the launch screen

A temporary test started the whole app with its real screens and stores and the real `expo-splash-screen` JavaScript. The stand-in for the native part followed the rules read in its Swift and Kotlin files. The test noted what was on screen when the launch screen left. It has been removed.

| Start                                                                      | Launch screen                                       |
| -------------------------------------------------------------------------- | --------------------------------------------------- |
| Discover, with a stored area                                               | Leaves with Discover drawn                          |
| New person, also on a link to a tab or to interests                        | Leaves with Welcome drawn                           |
| Event link, before and after onboarding, and without an event              | Leaves with the event screen or its message drawn   |
| No network                                                                 | Leaves with the area selector drawn                 |
| Failed read of the area, the appearance, both, or the saved events         | Leaves with the first screen drawn                  |
| The database cannot be opened                                              | Leaves with the area selector drawn                 |
| Unknown link                                                               | Leaves with Expo Router's "Unmatched Route" page    |
| `/_sitemap`                                                                | Leaves with the page drawn                          |
| JavaScript error at startup, outside drawing                               | Leaves at once, before the error is reported        |
| The app is drawn a second time while it keeps running                      | Leaves again                                        |
| Error while drawing a screen or a provider, or while loading a layout file | JavaScript does not remove it; see below            |
| The read of the area never ends                                            | Stays. This is the risk already written in the plan |

It never left before the first screen was drawn. The calls that keep and hide it run in order on both platforms, because each uses one queue.

**Errors while drawing.** The app has no error screen, and React Native reports these errors without going through Expo Router. In a release build React Native then closes the app on both platforms, so nobody stays on the launch screen. This comes from reading the sources, not from a device. In a development build the error is shown over the launch screen. It was the same before this change. Expo Router removes the launch screen only after errors outside drawing, as [plan.md](plan.md) now says.

**Added test.** "The launch screen also leaves when the area cannot be read". With a planted fault that hides the launch screen only when the area was read, the existing launch screen and onboarding tests all passed, although the person would have been stuck. The new test fails with that fault. The fault was removed.

## AC05: fingerprint

- `node --test scripts/build-cache.test.mjs`: 9 of 9 pass. It changes each image and expects a new fingerprint, for both platforms.
- Expo's fingerprint of the real project contains both launch images, with the hash of their content, on iOS and on Android.

## AC06: nothing else changed

- Without the new plugin, `app.json` has the same content as in the base commit.
- The two iOS app icons are identical to the brand files. Android's icon layers match them too, and the icon color is still `#93442C`.
- Full check (`mise exec -- pnpm run check`): passed on the final state, 614 mobile tests in 66 files.

## Not verified

- A real phone. The devices were a simulator and an emulator.
- An error while drawing in a release build; the statement above comes from the sources.

## Devices

By the coordinator on 2026-12-28, with release builds of the final app code on the existing devices. No device was created. Each start was recorded and looked at frame by frame. The API was not running, so the first screens show their messages for a missing connection.

### iPhone 17 simulator, iOS 27.3 (AC02, AC04, AC06)

This was Mireqo's first release build for iPhone; it needed no other change.

| Start                                                                            | Result                                                                               |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Discover, light and dark                                                         | Logo centered and whole, then Discover. No blank view                                |
| New person                                                                       | Logo, then Welcome                                                                   |
| Event link                                                                       | Logo, then the event screen                                                          |
| Unknown link                                                                     | Logo, then Expo Router's "Unmatched Route" page                                      |
| Mireqo set to dark on a light phone                                              | Light logo, then the dark logo for a moment, then dark Discover. See the first limit |
| The same with 20 busy processes on the Mac (load 140), 5 dark and 4 light starts | No blank view                                                                        |
| `/_sitemap`                                                                      | The app closes. Not caused by this change, see below                                 |

- **Limit, a rare white flash of 0.1 seconds.** With Mireqo dark on a light phone, it was seen in 3 of 23 starts made about a second after the phone itself was switched from dark to light, and in none of 25 other starts. It also happened with a trial version that hid the launch screen a full second later, so the moment of hiding is not the cause. It was not seen when both have the same appearance.
- **`/_sitemap` closes a release build.** Expo Router's page reads `window.location.origin`, which exists only in development (`Cannot read property 'origin' of undefined` in the phone's log). The "Unmatched Route" page has a link to it. This was so before.
- The chosen area was still there after the release build was installed over the development build. The new development build then replaced it and runs with Metro; the stored data is identical to the backup made before.

### `Medium_Phone` emulator, Android 17 (AC03, AC04, AC06)

Also the first release build for Android, without other changes. The `adb` list showed one more device, `emulator-5562`: that is an audio program of this Mac that uses the same port. It stops `pnpm run android`, so Gradle was called directly.

| Start                                         | Result                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------- |
| Discover, light and dark                      | Whole logo inside the circle, then Discover. No blank view and no fade |
| New person                                    | Logo, then Welcome                                                     |
| Event link                                    | Logo, then the event                                                   |
| Unknown link                                  | Logo, then "Unmatched Route"                                           |
| Mireqo set to dark on a light phone, 4 starts | Light logo, then dark Discover, without a view in between              |

The new development build then replaced the release build and runs with Metro. The chosen area and the saved event are identical to the backup made before.
