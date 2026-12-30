# Quick Back review

2026-12-30. **Successful.** On Android, Back pressed while a page slides in now shows the previous page. Nothing must be fixed.

Reviewed: the uncommitted changes in `.worktrees/quick-back`, base `ff77666`, state `3ea9bc3df00bcb87f94fd39cb39161b703686754`, the one in [testing.md](testing.md).

## Assessment

- **The cause is proven.** The log of the fault shows the removal cancelled and the page set to visible, but its view is never added again. The source of 4.26.0 explains why, and the library's own PR 4342 describes the same fault. Its title says "Stack v5", but the changed class is also the one that Mireqo's stack uses.
- **It is the right fix, and the smallest sound one.** 4.26.1 does not have it, 4.26.2 does. The version is in Expo's range. The fix is one short method, and it is in the Android build that was tested.
- **The other changes in the library do not reach Mireqo.** They are the ones in the plan. The library passes the header insets itself, so their new default values change nothing.
- **The lockfile change is limited to this library.** Apart from its version, checksum and accepted React Native versions, only the identifier of `expo-router` changed, because it is made from the versions it uses.
- **No other document needs a change.** `build.md` already says to make the native folders and the development build again after a native dependency changes.

## Evidence

| ID   | Judgment                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------ |
| AC01 | Enough. Empty in 28 of 32 tries before, 0 of 96 after, and none in the 114 tries of the tester         |
| AC02 | Enough. Pages were opened again and closed normally                                                    |
| AC03 | Enough. Slow Back and the page's own button                                                            |
| AC04 | Enough. The two Android database copies have the same content                                          |
| AC05 | Enough. The build has 4.26.2, and the test opened and closed pages with buttons and the swipe          |
| AC06 | Enough. The log shows 687 tests passed, the state is the same, and the tester ran `expo install` again |

## Findings

All optional, and all three were done before the commit: the line is gone, both bundles were made without an error, and the changelog names the steps.

1. `testing.md` says that the plan does not name the change in accepted React Native versions. The plan names it now, so that line should go.
2. `build.md` asks for both bundles with `expo export` after a native dependency is upgraded. The records do not mention it. The risk is very small: the library imports nothing new, and both development apps ran with the same check for left-out packages. Run it, or write down that it was not run.
3. The changelog should say to run `pnpm install`, make older native folders again and make the development build again.

## Accepted gaps

- A quick Back was not tried on iOS. The fault is in Android code, and the only iOS code that changed is for iPad columns.
- A physical phone, other Android versions and a release build were not tried.
- There is no automated test, because Jest does not run this native code.

## Checks by the reviewer

Compared the three versions of the library, the installed package and the lockfile; read the logs, the iOS test and its pictures; and found the fix inside the Android build. The full check was not repeated, because the state is the same. No device was used.

## Delivery

- Commit: `e029ba1`, pushed to `fix/quick-back`.
- PR: https://github.com/EliothMonroy/mireqo/pull/69, open and not merged.
- Cleanup: the emulator is as before and closed, and the local servers and Xcode build files are gone. The branch and the worktree stay while the PR is open.
