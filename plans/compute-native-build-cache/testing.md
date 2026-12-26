# Testing

Verdict: **the four defects found first are fixed; 1 minor defect remains**. Tested the uncommitted working tree on `ff2dbb7`, 2026-12-25, with temporary directories and a fake `adb`. No native build was run by the tester and the real cache was not changed.

## Remaining minor defect

- `apps/mobile/build-cache.cjs:42`: when `adb` fails, `androidArchitecture` throws, and Expo does not catch it, so the cache stops the whole command instead of being skipped. Reproduced with `adb` missing, with `ANDROID_HOME` unset and with a device that disappears after `adb devices`.
  - `pnpm android` sets `ANDROID_HOME` and checks for `adb` first, so there only the last case can happen. Expo asks for the key again after installing the app, so unplugging the device then would end a successful build with an error.
  - A direct `expo run:android` without `ANDROID_HOME` is affected too, although Expo itself falls back to the default SDK location.
  - Expected: no key (`null`), so the app is compiled and not shared.

## Found and fixed

1. The key left out config plugin packages. It now contains the installed `lock.yaml`: changing `expo-build-properties` from 57.0.24 to 57.0.99 there changed the iOS and Android keys, and unchanged input kept them.
2. A build of an outdated native project could be shared. Generating for A, changing the project to B and returning to A now shares nothing. With the project back in its generated state it is shared.
3. The Android key had no architecture. An arm64 and an x86_64 device now give different keys, and two arm64 devices the same one. Devices of both kinds together, no device, or only an offline device give no key. `--all-arch` has its own key.
4. A `.DS_Store` in the cache was returned as the app. Now `Mireqo.app` is returned, and nothing when no app is present.

## Other results

- `node --test scripts/build-cache.test.mjs`: 5 of 5 passed.
- The tester's `pnpm run check` before the fix (load 154) exited 1 because one test exceeded the 5 s limit, the known problem on `main`; its file alone passed 58 of 58. The implementer reports exit 0, and a successful iOS run in two worktrees, after the fix.
- From Expo's code: the provider is called only for iOS simulator builds; the key is calculated again before storing; `--no-build-cache` gives no key, so nothing is read or stored.
- The key now changes with every installed package version, also for backend or test tools, and with most scripts in `apps/mobile/package.json`. `compute-mobile-tests` changes such a script, so merging it causes one extra compile for each platform.

## Not verified

- An Android build or a real `adb`, and installing or launching a reused app on either platform.
