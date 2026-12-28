# Testing

**Result: passed** on 2026-12-27, for all four parts. No defect that blocks. The reviewer decides on success.

Tested: the uncommitted tree on `f7e1e86`, state `73caf071c73c2dec8eb4d44eb42e0d9e7978f08d`. That is the state of the implementer's full check, and it did not change, so the check was not repeated. No product code and no test was changed.

Devices: iPhone 17 simulator (iOS 27.3) and the `Medium_Phone` emulator, on an M4 Pro Mac. Release builds, `main` at `f7e1e86` against this change, with a local stub of the API. No real phone.

## 1. Without a device

| Question                         | Result                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does the JavaScript use them?    | The iOS bundle has none of the four. The Android bundle has `@expo/ui` and none of the other three. `main` and the change have the same bundle, byte for byte, on each platform                                                                                                                                                         |
| Does other native code use them? | Searched every pod specification, Gradle file, module configuration and native source in the installed packages, also for classes found by name. Only `expo-modules-core` uses Worklets, and only if it is linked. The dev launcher lists two Reanimated search paths, which do no harm. Screens mentions the packages only in comments |
| What is gone from the apps?      | iOS: 87 `ExpoUI` strings and 578 of the others become 0, and the app no longer loads SwiftUI, Charts and Combine at launch. Android: `libreanimated`, `libworklets`, `libgesturehandler` and its codegen library, nothing else                                                                                                          |
| `expo prebuild --clean`          | Works, replaces an old folder and leaves `package.json` alone                                                                                                                                                                                                                                                                           |
| Development build                | Builds on iOS, starts, loads the app from Metro and opens the developer menu. The Android one was built by the implementer and not started                                                                                                                                                                                              |
| `expo-doctor`                    | 20 of 20, as on `main`. The check that sends package names to a public directory was off. `expo-modules-autolinking verify` passes                                                                                                                                                                                                      |
| EAS                              | Not run: the project has no `eas.json`. EAS runs the same prebuild and autolinking                                                                                                                                                                                                                                                      |

**The guard**, with real Metro bundles on both platforms: plain, deep and dynamic imports, a re-export, `react-native-screens/gesture-handler`, `react-native-screens/reanimated` and `expo-router/js-stack` all stop with the message. `@expo/ui` stops on iOS and builds on Android. An optional `require` gets "Cannot find module".

**The tests** fail, as they should, without the guard, with deep imports allowed, with a match that is too wide, with `@expo/ui` also left out on Android, and with it linked again on iOS.

**The configuration** is as small as it can be. Expo replaces a common list with the platform's list instead of joining them, so the three shared names have to be there twice. `package.json` is the only place Expo reads it from.

## 2. iPhone simulator

Launch with 5 saved events, alternated, in milliseconds:

|                                                  | `main`, median (range) | This change   | n each |
| ------------------------------------------------ | ---------------------- | ------------- | ------ |
| Launch until Discover stops changing, from video | 1,517 (1,441-1,610)    | 762 (708-981) | 10     |
| Launch until the events arrive                   | 1,490 (1,406-1,767)    | 676 (658-705) | 8      |
| Launch until the last main-thread work           | 1,577 (1,478-1,849)    | 760 (741-790) | 8      |
| Main-thread CPU in the first 5 s                 | 1,046 (1,006-1,080)    | 421 (416-430) | 8      |

- The slowest launch of the change is faster than the fastest of `main`. The load of the Mac was 9 to 39.
- "Until the first card" has no picture of its own: on this phone the first card is below the visible part of Discover. The rows for the events and the last work stand in for it.
- A simulator repeats work at each launch that a real iPhone caches after the first. This is **no promise for a real iPhone**.

Walk through the app from a fresh install, in light, dark and at the largest text size, `main` and the change: onboarding with swipe back, Discover, area sheet, list, filters, calendar, details with swipe back, share sheet, search with keyboard, saved, settings, theme, reminders with the permission question, About, interests, and a restart that keeps the saved event.

- All steps work. The screens have the same labels and the same picture. The only differences are scroll positions a few points apart, which come from the test's drag.
- The log has no missing module and no kind of error that `main` does not have.

## 3. Android emulator

| Launch until the first card, 5 saved events, ms | `main`, median (range) | This change   | n each |
| ----------------------------------------------- | ---------------------- | ------------- | ------ |
| First series, while the iPhone test also ran    | 492 (379-552)          | 510 (449-943) | 16     |
| Second series                                   | 494 (403-608)          | 491 (436-770) | 20     |

- **No difference in launch time on Android.** In the first series, one block of four launches of the change was slow; it did not come back in the second.
- The same walk, with 34 records per run, passes in light and dark for both apps, with the same labels. At font size 2.0 three steps of the test script fail in the same way on both apps, because it expects a heading that is then off the screen.
- `@expo/ui` with a core built without Worklets: no error from `ExpoUI`, `expo-modules-core`, SoLoader or JavaScript, and no crash. Four warnings that `main` logs about Reanimated and Gesture Handler are gone.
- On Discover both apps use 6 to 7 ms of CPU per second. In the background it is 0, apart from one window of 0.8 with the change. The endless loop of #41 has not come back.

## 4. The artwork of #43 together with this change

One build of both on each platform, and the artwork is fine; see the comment for #43. Sizes: iOS 45.8 to 36.2 MB, APK 50.5 to 41.8 MB.

## Findings, all low

1. An import by absolute file path gets past the guard. Nobody writes that by accident.
2. A misspelled name in the list passes the tests, and the package is then linked again.
3. If somebody deletes the whole `expo` block from `package.json`, Metro stops with an unclear `TypeError`. Removing single names, as the message says, works.
4. CI does not bundle the app, as `implementation.md` says.

Not caused by this change: at the largest text size iOS breaks words such as "Save-d" and "chang-e".

## Not verified

A real iPhone or Android phone, sizes in the stores, an EAS build, a running Android development build, VoiceOver and TalkBack, and the combination with #42.

## Clean-up

The test app is gone from both devices. Appearance, text size and the list of apps are as before; the simulator is on, as it was, and the emulator is off. The user's own app was not touched: on Android its version and the checksum of its files are the same.
