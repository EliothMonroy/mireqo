# Launch screen implementation

Worktree `.worktrees/launch-screen`, branch `feat/launch-screen`, base `origin/main` at `cd8d7ac`. No commit by the implementer. Mobile only: no API, database, worker or permission change.

## Changes

- `expo-splash-screen` 57.0.12 in `apps/mobile`, the version that the installed Expo 57.0.34 expects.
- `app.json`: the plugin with the two brand images, the two colors and `imageWidth` 200.
- `src/app/_layout.tsx`: turns Android's fade off and keeps the launch screen from the moment the root layout is drawn.
- `src/bootstrap/RootNavigator.tsx`: hides it one frame after the first screen is drawn.
- `jest.setup.cjs`: a stand-in for the package, which otherwise warns in every test that loads the root layout.
- Tests: `src/test/launch-screen.test.tsx` (new), and the launch images in the fingerprint test of `scripts/build-cache.test.mjs`.
- `build.md`, `architecture.md` and the brand guide.

The plan expected no JavaScript change. That was wrong; see D04 to D06 in [decisions.md](decisions.md).

## Host checks

- **Generated projects** (`expo prebuild --no-install` with the old and the new `app.json`, compared with `diff -r`): only launch screen files differ: images, colors, the storyboard, Android's launch theme and strings, and one call in `MainActivity`. In the Xcode project only a random identifier differs.
- **Size on Android:** the "m" is 120 points wide and reaches 73.7 points from the center; the system's circle has a radius of 96.
- **Fingerprint:** changing any of the images, the two launch images included, changes it on both platforms.
- **Planted faults**, each noticed by `launch-screen.test.tsx`: Expo Router decides alone, held while the file loads, never hidden, hidden before the area is read, fade left on.
- **Full check:** passed on 2026-12-28, 613 mobile tests in 66 files. State `8abb84c18eff4b94d62308685eb830f65b15a1ff`.

## Limits

- When Android draws the activity again while the app keeps running, the package restores its 0.4 second fade for that one time.
- Someone whose appearance in Mireqo differs from the phone's still starts with the phone's one.
