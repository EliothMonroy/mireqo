# Quick Back plan

## Goal

On Android, pressing the system's Back while a page is still sliding in shows the previous page, as it does at any other moment. Today the screen stays empty until Mireqo is closed.

## Cause

Seen on 2026-12-30 on `Medium_Phone` (Android API 37) with `react-native-screens` 4.26.0, in Android's own log of its fragments and in its list of views.

1. Opening a page removes the previous one with an exit animation. During it the library blocks Android from finishing the removal (`blockFrameworkTransitionFinalization`, added in [their PR 4161](https://github.com/software-mansion/react-native-screens/pull/4161)).
2. Back during the animation cancels the removal and brings the previous page back. Android asks to end the old transition, but the block ignores it. The view still has its parent, so Android does not add it again.
3. The library then takes the cancelled animation for a finished one and detaches the view. Android counts the page as shown, but the stack has no view.

Mireqo's own code is not involved. The library fixed it in [their PR 4342](https://github.com/software-mansion/react-native-screens/pull/4342): a cancelled animation lifts the block first. The fix is in 4.26.2.

## Approach

Update `react-native-screens` from 4.26.0 to 4.26.2. It is the smallest version with the fix and inside the range of Expo SDK 57 (`~4.26.0`). No workaround in Mireqo, no change of source, backend or contracts.

Between the two versions there are three other small changes: a condition in the native Android tabs, columns on iPad (Split), and default values for the insets of a native header. Mireqo uses none of the three: its tabs are drawn in JavaScript and its headers are hidden. The library also no longer asks for React Native 0.84 or later; Mireqo has 0.86.3.

## Acceptance criteria

| ID   | Criterion                                                                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | On Android, Back at any moment while a page slides in shows the previous page: Interests, About, an event, a list, and an event opened from a list |
| AC02 | Afterwards the page still works: it can be opened again, and a normal Back works                                                                   |
| AC03 | Opening and closing pages at a normal speed is as before on Android, with the page's own button and with the system's Back                         |
| AC04 | The new development build installs over the earlier one and keeps its data                                                                         |
| AC05 | An iOS build with the new version compiles, opens, and opens and closes pages as before                                                            |
| AC06 | The full repository check passes, and `expo install --check` reports no mismatch                                                                   |

## Verification

The fault is in native Android code, which Jest does not run, so no automated test here can show it. It is checked on the emulator with the same timed Back at several delays, before and after the update. Native builds: one for each platform, made by the coordinator.
