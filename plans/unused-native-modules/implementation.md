# Implementation

## Which native modules each bundle uses

From the source maps of a production `expo export` of `f7e1e86`, compared with `expo-modules-autolinking resolve` and `react-native-config`.

| Native module                                                                                                                                                                                        | iOS bundle                     | Android bundle                 | Decision                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `@expo/ui`                                                                                                                                                                                           | Not present                    | 81 modules, from `expo-router` | Left out on iOS only                                                                                           |
| `react-native-reanimated`                                                                                                                                                                            | Not present                    | Not present                    | Left out on both                                                                                               |
| `react-native-worklets`                                                                                                                                                                              | Not present, blocked since #41 | Not present, blocked since #41 | Left out on both                                                                                               |
| `react-native-gesture-handler`                                                                                                                                                                       | Not present                    | Not present                    | Left out on both; on iOS it cannot stay without Worklets                                                       |
| `expo`, `expo-modules-core`, `expo-asset`, `expo-constants`, `expo-linking`, `expo-network`, `expo-notifications`, `expo-application`, `expo-router`, `expo-sqlite`, screens, safe area, masked view | Used                           | Used                           | Kept                                                                                                           |
| `expo-glass-effect`                                                                                                                                                                                  | Used                           | No native half                 | Kept                                                                                                           |
| `expo-font`                                                                                                                                                                                          | Not present                    | Used                           | Kept: part of `expo`, 0.2 MB                                                                                   |
| `expo-symbols`, `@expo/dom-webview`                                                                                                                                                                  | Not present                    | No native half / not present   | Kept: 0.13 MB of code on iOS together, too little to maintain an entry for                                     |
| `expo-file-system`                                                                                                                                                                                   | Not present                    | Not present                    | Kept: `expo-modules-core` looks its native class up by name, so the JavaScript bundle does not prove it unused |
| `expo-system-ui`, `expo-status-bar`                                                                                                                                                                  | Native only                    | Native only                    | Kept: they apply `app.json` settings without JavaScript                                                        |
| `expo-keep-awake`, `@expo/log-box`, `expo-dev-*`, `expo-manifests`, `expo-json-utils`, `expo-updates-interface`                                                                                      | Development                    | Development                    | Kept for development builds                                                                                    |

## Change

- `apps/mobile/package.json`: `expo.autolinking.<platform>.exclude`. Expo's autolinking applies it to its own modules and to React Native ones. No patch and no generated file is edited.
- `apps/mobile/metro.config.cjs` reads the same list, so the list exists once. Reanimated and Worklets also need the block and lint rule of #41 removed.
- `architecture.md` ("Unused native modules") and `build.md`.

### Why it is safe to leave Worklets out

- **Android:** `expo-modules-core` looks for the Gradle project and compiles without its Worklets part when it is missing. `@expo/ui` still declares functions that take a worklet; without Worklets the core gives them its fallback converter (`FrontendConverterProvider.cpp`), and nothing calls them because #41 already keeps Worklets out of the JavaScript.
- **iOS:** the adapter pod is added only when the Worklets pod is there.
- **Gesture Handler on iOS** checks whether the Worklets _package is installed_, not whether it is linked. With only Reanimated and Worklets left out, `pod install` stops: "Unable to find a specification for `RNWorklets (>= 0.8.0)`". Gesture Handler is unused, so it is left out too.

## Guard

- **Bundling fails**, in development and release, when a left-out package is imported on that platform. The message names the importer, the package and the entry to remove. Checked with real Metro bundles: `@expo/ui` fails on iOS and builds on Android; Gesture Handler, Reanimated and `expo-router/drawer` fail on both.
- An optional `require` in `try`/`catch` gets "not installed" instead of JavaScript without its native half. For Reanimated this also removes the first low finding of #41, where such a `require` stopped the build.
- `scripts/native-modules.test.mjs` checks every entry of the list on its platform and that Android keeps `@expo/ui`. It failed before the change. In `scripts/worklets.test.mjs`, `@expo/ui` is no longer an example of a permitted package, because iOS now refuses it.
- CI does not bundle the app, so an upgrade that starts using one of these packages passes `pnpm run check` and stops at the next bundle.
- Not covered: native code of another package that needs a left-out one. That fails in `pod install` or in the compiler, or, if it looks the class up by name, only when it runs.

## Sizes

Same commands for each build, Hermes, release, arm64 only. iOS is a simulator build; all three have the same `main.jsbundle`, byte for byte.

| iOS                | All files, bytes    | Zipped, bytes       |
| ------------------ | ------------------- | ------------------- |
| `main` f7e1e86     | 57,788,949          | 22,494,740          |
| Without `@expo/ui` | 50,584,965          | 21,116,091          |
| This change        | 45,810,709 (-20.7%) | 20,158,009 (-10.4%) |

`@expo/ui` accounts for 7.2 MB, the other three for 4.8 MB. Their linked code is 939 KB (Reanimated), 334 KB (Worklets) and 234 KB (Gesture Handler); the rest is symbols and generated code. A store build strips more, so expect less there.

| Android APK    | Bytes              |
| -------------- | ------------------ |
| `main` f7e1e86 | 53,872,006         |
| This change    | 50,512,952 (-6.2%) |

Of the 3.36 MB: `libreanimated.so` 1.50, `libworklets.so` 1.10, Gesture Handler 0.46, compiled Java and Kotlin 0.13, and the rest from smaller shared libraries.

## Checks

- Clean prebuild and release build: iOS simulator and Android, both succeed. The same for Debug, which holds the dev client.
- Development bundles build for both platforms, without the left-out packages.
- Expo's fingerprint changes on both platforms, so the shared build cache does not reuse an older build.
- `pnpm run check` passed: mobile 487 tests, scripts 42, contracts 13, backend 8, website 8. State: `73caf071c73c2dec8eb4d44eb42e0d9e7978f08d`. Only Markdown changed after it.
- **Not run: the apps.** No simulator, emulator or phone was started. Launch time was not measured; the 1,409 → 684 ms of the hunt is for `@expo/ui` alone.

## For the device session

`hunt/fix-native-modules/apps/`: `main.app` and `fix.app` (iOS), `main.apk` and `fix.apk` (Android). All are `com.mireqo.app.perf`, "Mireqo PERF", scheme `mireqo-perf`.

- iOS: `build-ios.sh <worktree> <label>`; API `http://localhost:3927`, the stub of `hunt/ios`.
- Android: `build-android.sh <worktree> <label>`; API `http://localhost:3917`, the stub of `hunt/device2`; debug signature.
- Check on both: launch, tabs, swipe back, sheets, date picker, search with keyboard, reminders. On Android look for errors of `ExpoUI` or `expo-modules-core` in the log.
