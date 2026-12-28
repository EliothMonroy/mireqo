# Plan: leave unused native modules out of the app

Approved plan, as given by the coordinating agent (planner role) on 2026-12-27. "hunt" is the performance hunt's folder outside the repository.

## Goal

Expo autolinking builds native modules into the app that its JavaScript never loads. Leave out those that are proven unused and safe to leave out.

## Evidence

The iOS bundle has no `@expo/ui`, but its native half is in the app. On the iPhone 17 simulator, launch until Discover stops changing took 1,409 ms with it and 684 ms without it (n=6, 5 saved events); app 56.7 → 49.7 MB, zipped 22.6 → 21.2 MB (`hunt/ios/REPORT.md`, part A). A real iPhone caches that work after the first launch, so the time gain is unproven there. Prototype: `expo.autolinking.ios.exclude` in `apps/mobile/package.json`.

## Do

1. List the autolinked native modules of each platform and which of them that platform's bundle uses. For the candidates (`@expo/ui` on iOS; Worklets and Reanimated on both): safety, size, what breaks later, and how someone would notice.
2. Exclude only what is proven unused and safe, with the smallest configuration in one place. Android keeps `@expo/ui`. Leave Worklets and Reanimated if excluding them needs patches or fragile configuration.
3. A small guard that fails clearly when an excluded module enters that platform's bundle.
4. Clean prebuild and release build for both platforms, without a simulator or emulator.
5. Sizes before and after with the same commands. Keep both iOS builds for a later device session.

## Out of scope

Dependency changes, patches, and any device session. No promise of a faster launch on a real iPhone.
