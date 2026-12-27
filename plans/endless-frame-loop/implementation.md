# Implementation

## Cause

Paths are inside `react-native-worklets` 0.10.1.

- Loading the package runs `init()` (`src/index.ts:10`), which calls `setupRequestAnimationFrame()` on the UI runtime (`src/initializers/initializers.native.ts:134` and `:212`).
- **The loop starts at `src/runLoop/uiRuntime/requestAnimationFrame.ts:81`** and asks for the next frame at `:64`, with no condition and no stop. This JavaScript is the same on both platforms.
- **Android** posts each frame at `AnimationFrameQueue.kt:68`. The queue has a pause, and `WorkletsModule.kt` has `onHostPause` that calls it, but the module never registers itself as a lifecycle listener (there is no `addLifecycleEventListener` in the package). This explains why the loop goes on after Home and while locked.
- **iOS** would restart a `CADisplayLink` for each frame at `apple/worklets/apple/AnimationFrameQueue.mm:82`. **Mireqo's iOS bundle never contained Worklets, so this loop never ran there.**

### Who imports it in the production bundle

From the resolver log and the source maps of `expo export`:

| Module                    | iOS         | Android                                                                              |
| ------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `react-native-worklets`   | Not present | 42 modules; the only outside importer is `@expo/ui/src/State/optionalWorklets.ts:7`  |
| `@expo/ui`                | Not present | 81 modules, imported by the toolbar files of `expo-router`, all named `*.android.js` |
| `react-native-reanimated` | Not present | Not present                                                                          |

`optionalWorklets.ts` requires Worklets inside `try`/`catch`, so it is conditional on the package being installed. `expo-router/drawer` (through `react-native-drawer-layout`) and Reanimated need it unconditionally, and neither is in the bundle.

## Chosen: (a), with an error instead of an empty module

- **An empty module, as in the prototype, is risky.** It gives `@expo/ui` the object `{}`, which passes its `if (worklets)` checks. At load two calls then fail inside a `try`; later, for example, its iOS pager would call `{}.isWorkletFunction` and crash instead of using its fallback.
- **An error in the resolver** is what Metro sees for a package that is not installed. An optional `require` throws and `@expo/ui` takes its documented path without Worklets. Every other import stops the build with a message that names `metro.config.cjs`.
- **(b) Also Reanimated:** not needed. It is not in the bundle, and it cannot be bundled without Worklets.
- **(c) Native parts:** see below.

The rule applies to everything Metro makes: development, release and web, on both platforms. That is right, because a difference between development and release would hide mistakes until release. Jest does not use Metro and is unchanged. The dev client's own screens are built into the native app and are unchanged.

## Guard

- Build: any required import of Worklets, Reanimated or `expo-router/drawer` fails, already when Metro first bundles in development.
- Lint (ESLint's own `no-restricted-syntax`, part of `pnpm check`): what the build would accept silently, which is an optional `require`, a `'worklet'` callback, and any `@expo/ui` import. It also reports a plain string with one of the package names. Without Worklets, `withAnimation` and `ObservableState.onChange` throw, and the pager jumps without animation.
- `scripts/worklets.test.mjs` tests the resolver on each platform and the lint rule.

A new dependency that requires Worklets optionally would still do less without a message.

## What the app uses

| Item                         | Made with                                        | Needs Worklets |
| ---------------------------- | ------------------------------------------------ | -------------- |
| Stack, swipe back            | `react-native-screens`, native                   | No             |
| Tabs                         | `expo-router` bottom tabs, React Native Animated | No             |
| Filter, date and area sheets | React Native `Modal`                             | No             |
| Keyboard                     | React Native `Keyboard`                          | No             |
| Toolbars of `expo-router`    | `@expo/ui`; loaded on Android, not used          | No             |
| LogBox, dev client           | React Native and native code                     | No             |

This is from the source and the bundle. The hunt used every interaction on Android with the prototype. The tester then ran the error variant on the emulator (`testing.md`).

## Measurements

Bundle, one export each, exact bytes (Hermes bytecode; gzip -9 in brackets):

| Platform | Before                | After                 | Difference      |
| -------- | --------------------- | --------------------- | --------------- |
| Android  | 2,925,560 (1,205,639) | 2,838,104 (1,174,141) | -87,456 (-3.0%) |
| iOS      | 2,650,780 (1,080,577) | 2,650,848 (1,081,363) | +68             |

On iOS the modules and their contents are identical; only their order differs, which also happens between two builds of the same code. On Android exactly the 42 Worklets modules are gone.

Idle work on Android, measured by the hunt with the prototype (`hunt/android2/REPORT.md`) and not repeated for the error variant:

| Main thread                               | Before     | After |
| ----------------------------------------- | ---------- | ----- |
| After Home, CPU ms/s, median of 5 (worst) | 6.4 (13.1) | 0 (0) |
| Locked with Mireqo open, wakeups/s, 1 run | 52-53      | 0     |
| Discover idle, CPU ms/s, 5 runs           | 7.8        | 4.9   |

## Proposal for later: leave out the native parts

`libreanimated.so` (1.50 MB) and `libworklets.so` (1.10 MB) stay in the arm64 app: 2.6 of 54.0 MB, 5%. Removing the packages with a pnpm override left them in the APK. Expo autolinking's `exclude` should do it, but was not tried; it changes the native build of both apps, and `expo-modules-core` has its own Worklets integration. It saves size only, no idle work. Worth a separate look, not urgent.

## Checks

- `pnpm run check` passed after the review changes (load 14 to 18): mobile 410 tests, scripts 38, contracts 13, backend 8, website 8. State: `e67e7c4e3f61cacd25e0af834cc49b8a8f9ed818`. Only Markdown changed after it.
- Release probe bundles (`probes.sh`): importing Worklets, Reanimated or `expo-router/drawer` stops the build with the message. An optional `require` builds, and running that bundle in Node gives "Cannot find module", caught. `withAnimation` from `@expo/ui/swift-ui` builds, which is why lint reports `@expo/ui`.
- **Review changes leave the app code alone** (`identical.sh`): the tested and the current `metro.config.cjs`, each exported with an empty cache and the same environment, gave byte-identical bytecode on both platforms. The reviewer found that this depends on the order of modules, which varies between builds of the same code; the modules and their contents are always the same (`testing.md`). These files differ by 20 and 32 bytes from the table above, because that series had another API address from Metro's shared cache.
- Development bundles of the app build on both platforms, without Worklets.
- Not run by the implementer: any device or simulator, native builds, and the integration tests (no backend change).

Nothing was left running.
