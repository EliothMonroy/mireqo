# Testing

**Result: all acceptance criteria pass and no defect is open.**

Tested state: uncommitted changes on `ff2dbb7`, including untracked files, on 2026-12-25, with `ls` comparing the screen with a snapshot from before the input. Existing `Medium_Phone` emulator (API 37), Android Settings and Phone. iOS was not touched. Results marked "earlier" come from previous rounds and were not repeated on the final code.

## Acceptance criteria

| ID   | Result | Evidence                                                                                                                                                                                 |
| ---- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass   | Earlier, 8 alternating rounds: old read median 2.25 s, new 0.07 s as a further step. Final code, load average 22: 0.06 s as its own command, about 0.01 s as a further step              |
| AC02 | Pass   | Earlier: stops at the first failure with exit 1 and names the step, also for a screenshot that cannot be saved and a helper killed during a step                                         |
| AC03 | Pass   | Final code: 30 swipes of 20 ms and 30 of 300 ms all scrolled and opened no row. Earlier: 60 swipes of -5 to 50 ms over rows opened none. A 5 px swipe is a tap, which is Android's limit |
| AC04 | Pass   | Earlier: mistyped steps, steps after `stop`, a bad `--timeout`, an unknown serial and two connected emulators were refused                                                               |
| AC05 | Pass   | Final code: after `stop` no helper was left and `uiautomator dump /dev/null` worked, 5 of 5; the next command started the helper again, 5 of 5                                           |

## `ls` right after input

| Steps                            | Stale lists | Load average |
| -------------------------------- | ----------- | ------------ |
| `'tap Network & internet' ls`    | 0 of 140    | 20 to 305    |
| `'key 4' ls` from that page      | 0 of 80     | 20 to 113    |
| `swipe` over the home list, `ls` | 0 of 240    | 22 to 113    |

- Three swipes returned the same list as before. The screen was still the same when read again 0.7 to 4 s later, so the lists were correct; in the two cases that were logged, the list was already at its top.
- When the input changes nothing, `ls` returned after a median of 5.2 s, at most 5.3 s, in 10 tries.

## Input and interruption

- In Phone, one tap, one key and `type 12345` each entered exactly their digits in 20 of 20 tries. A tap, a tap and a key in one command did in 20 of 20, and ten taps in 5 of 5.
- After Ctrl-C during a `wait`, the next command took 0.3 to 0.4 s in 5 of 5 tries. After Ctrl-C during an `ls` that waited for a change, it took at most 4.5 s in 5 of 5.
- Earlier: `--timeout` held for limits of 0.3 to 10 s, and `gone` failed and succeeded as documented.

## Automated checks

- `node --test scripts/*.test.mjs`: 14 pass. `pnpm run lint` and `pnpm run format:check` pass.
- Earlier: `pnpm run check` by the coordinator, replacing a helper from another source version, two cold starts at once, first use with compilation, punctuation in `type`, and the Mireqo journey documented in `build.md`.

## Resolved defects

- D1: `stop ls` is refused before anything runs.
- D2: every failure during a step names the step.
- D3: `ls` right after input no longer lists the previous screen.
- D4: the tool runs through a linked directory or a link to the script.
- D5: an interrupted `wait` or `gone` does not hold up the next command.

## Observations

None of these blocks delivery. `build.md` covers the first two with its advice to put a `wait` for the expected content before `ls`.

- `ls` can catch a screen between two changes. In 19 of the 240 swipes the list was still scrolling, so its rows and positions were out of date moments later. After the tap above, the Wi-Fi name was often still missing.
- With two inputs that each change the screen, `ls` can show the result of the first: `'tap Network & internet' 'key 4' ls` listed the page in 15 of 15 tries, and the home screen followed in 13 of them.
- One swipe up in the middle of the list ended at its top. It did not happen again in 45 tries; `adb shell input swipe` had no effect in 2 of 45 tries under the same conditions.
- `gone` also succeeds when the text is absent because the screen is off.
- Earlier, 2 of 75 tab taps in Mireqo right after a screen appeared had no effect.

## Not verified

Mireqo's own screens with the final code, physical devices, Android versions other than API 37, the 10-minute idle exit, and elements under the keyboard.

## Second round

On 2026-12-25, commit `6c3697a` on `8a64632`, after the fix for F1. No emulator was used.

- `node --test scripts/android-ui.test.mjs`: 6 pass.
- `parseStep` called with 44 steps: all 32 incomplete or malformed ones were refused, such as `tapxy 540 `, `swipe 1 2 3 `, double spaces, decimals and `key `. The 12 valid ones gave the expected values.
