# Plan: stop the endless frame loop

Approved plan, as given by the coordinating agent (planner role) on 2026-12-27. "hunt" is the performance hunt's folder outside the repository.

## Goal

`react-native-worklets` starts a permanent frame loop (about 60 per second) that the app does not need. Stop it with the smallest safe change.

## Evidence

Release build, Medium_Phone emulator (`hunt/android2/REPORT.md`). `expo-router` loads `@expo/ui`, which loads Worklets because it is installed. Main thread after Home 6.4 ms/s median → 0; phone locked with Mireqo open 52-53 wakeups/s → 0; Discover idle 7.8 → 4.9 ms/s. Prototype: an empty module in the resolver of `apps/mobile/metro.config.cjs`. Deleting the packages is not enough: pnpm reinstalls them as a required peer of `react-native-drawer-layout`.

## Do

1. Prove the cause in the source on Android and iOS, and list every importer of Worklets and Reanimated in the production bundle.
2. Compare (a) the resolver line, (b) also Reanimated, (c) leaving the native parts out or removing the dependencies. (c) is only reported; it would be a separate proposal.
3. Safety: a later adoption of Reanimated or Expo UI worklets must fail loudly and early, naming the resolver line. Check every navigation gesture and animation the app uses, development builds, jest, web and the dev client.
4. Tests: the resolver keeps Worklets out on iOS and Android, and the guard works.
5. Measure bundle size before and after for both platforms. No device: the Android numbers exist, and another agent checks iOS.
6. Records, `architecture.md`, and a comment that says why and when to remove the rule.

## Out of scope

Dependency changes, native size, and any device session.
