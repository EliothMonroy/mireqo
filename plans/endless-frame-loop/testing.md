# Testing

**Result: passed.** No defect that blocks the review. Tested state: `9299f7211010971ddefd509f6cba2010b14c9bc2`, uncommitted on `main` `abcf721`. No test or product file was changed, so the implementer's full check of the same state stands (`pnpm run check`, passed); it was not run again.

## Device results

Medium_Phone emulator (Android 37.1 image, arm64), release builds from Gradle as `com.mireqo.app.perf`, local stub server with 66 events per area, 5 saved events. The two builds took turns.

| Main thread                               | n each | Main             | Fix             |
| ----------------------------------------- | ------ | ---------------- | --------------- |
| After Home: frame callbacks per second    | 5      | 58.4 (56.4-60)   | **0 (0-0)**     |
| After Home: CPU ms per second             | 5      | 12.1 (7.1-26.3)  | **0 (0-0.3)**   |
| Locked: frame callbacks per second        | 5      | 52.2 (49.2-53.4) | **0 (0-0)**     |
| Locked: CPU ms per second                 | 5      | 10.4 (7.9-20.3)  | **0 (0-0)**     |
| Discover idle: frame callbacks per second | 5      | 58.6 (50.6-60)   | 57.6 (50-60)    |
| Discover idle: CPU ms per second          | 5      | 14.0 (8.5-90.4)  | 9.7 (6.2-23.4)  |
| Launch to first card, ms                  | 24     | 881 (724-1,068)  | 852 (703-1,205) |

Median (range). Frame callbacks are Android's `Choreographer#doFrame` over 5 s; CPU is over the next 10 s. "After Home" starts 6 s after Home, "locked" 8 s after the screen goes off. Android had not frozen the app in any of these windows.

- **The zeros are certain. The other CPU values are not exact:** the Mac's load was 48 to 71 during the idle runs, which raises CPU time. A pilot run at load 8 to 11 gave 7.5 → 0 after Home, 6.7 → 0 locked and 8.8 → 6.2 on Discover.
- **On the open Discover screen the frame callbacks do not stop.** React Native has its own. The CPU ranges overlap, so the saving there is likely but small.
- **Launch: no loss seen, and no gain claimed.** A first series of 20 each ran at load 51 to 91 and is not usable (medians 1,250 and 1,631 ms, up to 6.9 s). The table has the repeat at load 12 to 15.

## Walk through the app

34 records, 30 of them screenshots, for each build in light and in dark, starting from cleared app data. No step failed in the final runs. Covered: onboarding with back, all tabs, area sheet, list, filter sheet, date picker, Event Details and back, share sheet, search with keyboard, filter and back, saving, theme setting, notification permission, reminders on (two alarm entries on both builds), About, Interests, landscape, event link, Home and return, restart with the saved event kept. Back was the edge swipe.

- The text and positions on screen are the same on both builds, except the scroll offset of one screen after a swipe. The other pixel differences are clocks, the keyboard's shift state, fading scroll bars and dialog timing.
- The app's log has the same warnings on both builds; no crash and no JavaScript error.

## Checks without a device

- **Cause:** confirmed in the source. The loop in `requestAnimationFrame.ts` schedules itself without a condition, and loading the package starts it. The only importer in the bundle is `@expo/ui`'s `optionalWorklets.ts`, inside `try`.
- **Lost modules:** in new exports with a cleared cache, exactly the 42 Worklets modules are gone from Android, nothing was added and no other module changed. iOS has the same modules. `@expo/ui` checks for Worklets at every use, and the app does not use those parts.
- **Native build:** Gradle builds and autolinks the fix. The native Worklets library is still in the app and stays idle.
- **Breaking the rule:** a deep path, the Babel plugin path, a dynamic import, a relative path into the package and `expo-router/drawer` (development too) all stop the build with the message, on both platforms. Going from `main` to the fix with a warm Metro cache works.
- **Web:** the export fails on `main` and on the fix alike, because `react-native-web` is not installed.
- **Faults:** seven deliberate breaks (no block, empty module, Android only, no optional requires, rule off, no directive check, no `require` check) each fail the tests, with clear names.
- **Lint false positives:** none for the word `'worklet'` as a value, `react-native-worklets-core`, other directives or other requires. A type-only import of `@expo/ui` or Reanimated is reported; that is strict but harmless.

## Re-check by the reviewer

After the first review the lint rule and a comment in `metro.config.cjs` changed. **The reviewer, not the tester, checked this new state**, `e67e7c4e3f61cacd25e0af834cc49b8a8f9ed818`, on 2026-12-27. The device session was not repeated. Scripts and output: `hunt/review-frame-loop/`.

- **Lint:** 12 samples gave the same result as with the custom rule: nine reported once each, three permitted.
- **Bundle:** a new Android export has 1,662 modules and none from Worklets or Reanimated. The iOS export has 1,567 modules and none from Worklets, Reanimated or `@expo/ui`.
- **Same app code as the tested state:** one export with the tested `metro.config.cjs` and four with the current one, each with a cleared cache. The modules and their contents are the same in all five, on both platforms. **The bytes are not always the same:** Metro put the modules in one of two orders. Two of the four current exports are byte-identical to the tested one, and the other two are byte-identical to each other. The current configuration alone gives both orders, so the change does not cause this.
- **Forbidden imports:** Worklets, Reanimated and `expo-router/drawer` each stop an Android release bundle with the message.

The lint results under "Faults" above are from the custom rule.

## Findings, all low

1. **A library that uses Reanimated only if it is present stops the build**, because Reanimated is installed and needs Worklets: `try { require('react-native-reanimated') } catch {}`. It is loud and the message names the block. No such library is in the bundle today.
2. **Gradle does not notice a change in `metro.config.cjs` alone.** An existing `android/` folder with a finished release build keeps the old JavaScript, and so the loop, until another source file changes or the build is cleaned. This is not new with this change. Fresh builds are not affected.
3. Lint does not report `expo-router/drawer` or an inline `import('…')` type. The build stops the first; the second has no effect at run time.

## Not verified

- A real phone, battery use, and iOS on a device (T02).
- A development build on a device; its Android bundle was built and has no Worklets.
- The fix locked for longer than about 25 seconds. The hunt measured 5 minutes with the prototype.
- An EAS build. The local Gradle build is the nearest evidence.

`implementation.md` says the error variant has not run on a device. This record replaces that statement.

## Cleanup

`com.mireqo.app.perf`, both builds, the scratch copy and the stub server are removed, and the emulator is stopped. The settings and the record of `com.mireqo.app` (files, checksum, install time) are the same as before. The helper of `scripts/android-ui.mjs` stays in the emulator's `/data/local/tmp`. Scripts and raw results: `hunt/test-frame-loop/`.
