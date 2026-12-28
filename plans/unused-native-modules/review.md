# Review: unused native modules

**Verdict: Successful.** The app loses 12.0 MB on iOS and 3.4 MB on Android, both apps work as before, and no change to the code is needed.

Reviewed: the uncommitted tree on `f7e1e86`, state `73caf071c73c2dec8eb4d44eb42e0d9e7978f08d`, computed again.

## Is each exclusion safe?

Read in the source of the packages that remain:

- **`expo-modules-core`, Android:** Gradle looks for the Worklets project with `findProject` and goes on without it. The C++ code that needs it is inside `#if WORKLETS_ENABLED`. A function of `@expo/ui` that takes a worklet gets the converter for unknown types, and only a call with a worklet would fail. #41 keeps such calls out.
- **`expo-modules-core`, iOS:** `ExpoModulesWorklets` stays and compiles without Worklets. Only its adapter needs them, and the adapter is not in the new `Podfile.lock`.
- **`expo-router`:** its iOS code does not mention any of the four. In JavaScript, `@expo/ui` is imported only by `.android.js` files and a test helper, and Gesture Handler only by the JavaScript stack, which Mireqo does not use.
- **`react-native-screens`:** no native reference. Its optional `gesture-handler` and `reanimated` entries are not imported, and the guard stops them.
- **Classes found by name:** none belongs to the four packages.

## Relation with #41

The two rules overlap for Worklets, and both are needed. #41 keeps out the JavaScript, because of the frame loop; this change keeps out native code. If Gesture Handler returns on iOS, native Worklets must return with it, and then only the block of #41 still prevents the loop. The messages lead from one rule to the other. The lint rule stays correct.

## Findings

None prevents success.

1. **A misspelled name, or a deleted `expo` block: no change asked.** A wrong name only makes the app bigger again. Without the block, Metro stops at once at the line that reads it. More code would cost more than it saves.
2. **The documentation did not say what to do at an upgrade**, and `package.json` cannot hold a comment. `build.md` now does. The comment in `metro.config.cjs`, the build message and `architecture.md` give the reason.
3. **"Only one place to change" was not right** for Reanimated and Worklets, which also need the rules of #41 removed. Corrected in `architecture.md`, `implementation.md` and the PR text.
4. **The device walks had gaps that `testing.md` does not spell out.** On iOS, the script's About and Interests steps failed, on `main` as well, and a separate script then covered both pages. On Android at font size 2.0, the Settings, Interests and restart steps did not finish on either app.

Every size and time in the PR text was compared with the raw data, and the times computed again. They match.

## Not verified

A real iPhone or Android phone, store sizes, an EAS build, and a running Android development build. The combination with #42 was not run on a device.

## Delivery

Committed on the feature branch by the reviewer, then `origin/main` merged. The result of the full check on the merged state is in the PR text. The coordinator pushes, opens the PR and cleans up.

**Risk: low.**
