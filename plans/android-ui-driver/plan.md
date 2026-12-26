# Android UI driver plan

## Goal

Make reading and operating the Android app during native verification about 10 times faster.

## Evidence

The user asked on 2026-12-25 for an audit of slow tool calls in past agent sessions. Of 6.5 hours spent in tool calls, 2.9 hours drove a simulator or emulator. Agents wrote a throwaway script in each session around `adb shell uiautomator dump`. It starts a new process, opens a new connection and waits for a full second without screen changes on every read, and each `tap` and each check in a wait loop starts with a read.

## Scope

- A repository tool that reads the screen, taps, types, swipes, waits and takes screenshots on Android.
- Documentation in `build.md`.
- No application code, new dependency, or installed test app.
- iOS is excluded: the shared iPhone simulator was in use by another project, so a driver could not be verified.

## Acceptance criteria

| ID   | Criterion                                                                                             |
| ---- | ----------------------------------------------------------------------------------------------------- |
| AC01 | A screen read costs at most a tenth of `uiautomator dump` plus its script when chained in one command |
| AC02 | Steps run in order, stop at the first failure, and exit nonzero with the failed step                  |
| AC03 | A swipe never arrives as a tap, also on a busy machine                                                |
| AC04 | Mistyped steps and an unclear choice of device are refused before anything runs                       |
| AC05 | `uiautomator` works again after `stop`                                                                |
