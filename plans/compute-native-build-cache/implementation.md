# Implementation

Measured on the 14-core, 24 GB development Mac on 2026-12-25, with other projects running. CPU seconds are the comparable figure; elapsed times depend on the load.

## Result

- iOS Debug build in one worktree: 1,287 CPU s, 538 s elapsed (1,472 CPU s, 442 s in an earlier run). The same command in a second worktree with a changed JavaScript file: 27 CPU s, 63 s elapsed (28 CPU s, 32 s earlier). These figures leave out work that Xcode gives to system services.

## Checks

- After independent testing, the key gained the installed package versions and the Android architecture, a build is shared only if its generated native project is unchanged, and stray files in the cache are ignored. The two-worktree iOS run above was repeated with these changes.
- `node --test scripts/build-cache.test.mjs`: 6 of 6 passed. The sixth covers the last finding in [testing.md](testing.md): when `adb` or `xcodebuild` fails, the app is compiled and not shared. `pnpm run check` exited 0 with 214 mobile tests before that last fix.
- The fingerprint was identical in two worktrees and after a JavaScript change, and different after a change to `app.json`.
- `pnpm run ios --device generic --no-bundler` in two worktrees: the second reused the first build. The app was identical file by file and its signature was valid. It was not installed or launched on a simulator.
- No Android build was made. The Android path is covered only by unit tests and by reading Expo's code, which calls the provider in the same way.
