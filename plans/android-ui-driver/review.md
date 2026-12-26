# Android UI driver review

## Verdict: Successful

Second round, on 2026-12-25. Reviewed commit `6c3697a` on `8a64632` against [plan.md](plan.md), [decisions.md](decisions.md), [implementation.md](implementation.md) and [testing.md](testing.md). No emulator was used; the device results are the tester's from the first round.

### Finding from the first round

- **F1, AC04: fixed.** Coordinate steps and `key` now accept only whole numbers separated by single spaces. `tapxy 540 ` and `swipe 1 2 3 ` are refused, and both are in the test of mistyped steps. Every other incomplete or malformed step tried was refused too, and valid steps still give the same values, including negative coordinates and the default swipe duration.

### Checked in this round

- The fix only changes how a step is parsed, before anything reaches the device, so the device evidence for AC01, AC02, AC03 and AC05 still applies.
- The rebase only adds lines to `build.md`: the table row and the section on driving the app. The section on native builds from `main` is intact, and the text matches the code.
- `build.md` now says to put a `wait` before `shot`, as suggested in the first round.
- The full `pnpm run check` on this commit is run by the coordinator and was not repeated here.

### Suggestions, not done

- `Driver.java:54` accepts any process on the device that can reach the socket, and the helper can inject input. Checking that `client.getPeerCredentials().getUid()` is the shell or root user would exclude installed apps. Whether Android already blocks them was not checked. This matters most on a physical device.
- `connect` in `android-ui.mjs` always uses port 5037, while `adb` itself follows `ANDROID_ADB_SERVER_PORT`.

## Delivery

Delivered as a pull request from this branch, not merged. The changelog line is left out, because parallel pull requests would conflict on it.
