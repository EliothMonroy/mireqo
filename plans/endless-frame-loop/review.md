# Review: endless frame loop

**Verdict: Successful.** On Android the frame loop is gone, and nothing else in the app changes.

Reviewed: the uncommitted tree on `abcf721`, state `e67e7c4e3f61cacd25e0af834cc49b8a8f9ed818`, computed again.

## Two rounds

The first review, of state `9299f7211010971ddefd509f6cba2010b14c9bc2`, asked for two changes. Both are made:

1. **Simpler lint guard.** ESLint's own `no-restricted-syntax` replaces a custom rule. `boundaryRule` is as on `main` again.
2. **Correct comment.** `metro.config.cjs` now says that `package.json` lists both packages, and why removing them does not help.

The device results come from the first state. They still hold, because the app code is the same (see `testing.md`, "Re-check by the reviewer").

## Assessment

- **Cause:** confirmed in the source. `requestAnimationFrame.ts` schedules itself without a condition, and `@expo/ui` requires Worklets inside `try`.
- **Resolver rule: the smallest sound solution.** Metro ignores any resolver error for an optional import and passes on every other one. `@expo/ui` handles the missing package at each use. An empty module would pass for the real package.
- **Lint rule: needed.** `@expo/ui` and `'worklet'` functions build without Worklets and then throw or do less. The build would not report them.
- **Numbers:** the medians and ranges in the PR's timing table match the raw data.
- **Later adoption of Reanimated:** the build message and "Worklets" in `architecture.md` say what to remove and to measure the idle cost again.

## Findings

None prevents success.

1. **The order of modules in a bundle varies between builds of the same code.** Metro gave two orders in five exports. The implementer's "byte-identical" was true for that pair, but not for every pair. The PR and `implementation.md` now say so.
2. **CI does not bundle the app.** An upgrade that needs Worklets passes `pnpm run check` and stops at the next bundle.
3. **An Expo upgrade could use more of `@expo/ui` inside `expo-router`.** Lint reads only Mireqo's own source, so the Android screens need a look after an upgrade.
4. The tester's three low findings are accepted: an optional use of Reanimated stops the build, Gradle can keep old JavaScript until a clean build, and lint does not report `expo-router/drawer`, which the build does.

## Not verified

A real phone, battery use, an iOS device or simulator, and a development build on a device.

## Delivery

Committed on the feature branch by the reviewer, then `origin/main` merged. The result of the full check on the merged state is in the PR text. The coordinator pushes, opens the PR and cleans up.

**Risk: low.**
