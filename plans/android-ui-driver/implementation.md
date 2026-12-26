# Implementation

- `scripts/android-ui/Driver.java`: resident helper; one JSON request and reply per line.
- `scripts/android-ui.mjs`: command line, build and start of the helper, screenshots.
- `scripts/android-ui.test.mjs`: step parsing, device choice and output format.
- `package.json`: `android:ui`. `build.md`: usage and limits.

## Measurements

Existing `Medium_Phone` emulator (API 37), started with `-read-only -no-window`; Settings screen; 8 rounds alternating old and new. The old driver is the script from the last native session.

| Operation                                        | Load average about 32      | Load average about 250     |
| ------------------------------------------------ | -------------------------- | -------------------------- |
| Old: read the screen (also each check of a wait) | median 2.22 s, best 2.07 s | median 2.47 s, best 2.16 s |
| New: read as its own command                     | median 0.16 s, best 0.11 s | median 0.21 s, best 0.12 s |
| New: read as a further step                      | median 0.06 s, best 0.02 s | median 0.10 s, best 0.05 s |
| New: `wait` for shown text as a further step     | median 0.06 s, best 0.03 s | median 0.09 s, best 0.04 s |

The first column is the final code; the second was measured before the fixes for the tester's findings.

The first use in a checkout took 7.5 s, including compilation.

## Found while testing

- On a busy machine a swipe reached Android without moves and opened the row under it. Reproduced in 10 of 10 tries with a 20 ms swipe; 0 of 10 after the change, and 0 of 10 with 300 ms.
- Rows scrolled under a header are reported as visible with inverted bounds. They are left out.

## After testing

- Steps after `stop` are refused instead of dropped.
- Every failed step is named, also a screenshot that cannot be saved and a helper that ends.
- `ls` right after input waits up to 5 s until the labels or positions on screen differ from before the input. With a fixed wait of 1 s, 13 of the tester's 135 reads under load still showed the previous screen; now 0 of 100 did at a load average of about 100. When the input changes nothing, that read takes the full 5 s.
- The tool runs through a symlinked path.
- Waits are sent in requests of at most 1 s, so an interrupted command does not hold up the next one.

## Checks

- `pnpm run check` passes after the rebase, including the six tests of this tool.
- On the emulator: every step, each failure path, replacement of a helper from another source version, and `uiautomator dump` after `stop`.
- Mireqo itself was only read at its development launcher, because Metro and the API were not started. Its own screens were not driven.

## After review

- F1: coordinate steps accept only whole numbers separated by single spaces, so `tapxy 540 ` is refused. Both cases from the review failed before the change and pass after it.
- `build.md` says to put a `wait` before `shot`.
- Not done: checking which user opened the socket, and `ANDROID_ADB_SERVER_PORT`.
- Rebased onto `8a64632`; only `build.md` conflicted, in the command table and next to the new section on native builds.
