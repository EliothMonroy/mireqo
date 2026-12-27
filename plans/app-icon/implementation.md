# App icon implementation

Task M01. Base `origin/main` at `06456ea`, branch `feat/app-icon`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/app-icon`.

## Changes

| File                                                      | Change                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `apps/mobile/app.json`                                    | `icon`, `ios.icon` (light, dark), `android.adaptiveIcon`, all pointing to `assets/brand/`  |
| `apps/mobile/build-cache.cjs`                             | Adds the Android one-color icon to the fingerprint                                         |
| `scripts/build-cache.test.mjs`                            | One test: every icon path exists and changing each file changes its platform's fingerprint |
| `build.md`, `assets/brand/brand-guide.md`, `changelog.md` | Rebuild note and current facts                                                             |

`android.icon` is left out: Expo uses `android.icon` or else `icon` for the older launcher icons, so it would only repeat `icon`.

Difference from the plan: `build-cache.cjs` also changed. `@expo/fingerprint` 0.20.17 hashes the other icon files but not `android.adaptiveIcon.monochromeImage`, and it removes nothing else that would cover it. A new one-color icon would have reused a stored Android build.

## Generation (AC01)

`expo prebuild --no-install` (both platforms) in a copy of the worktree under `/tmp`, since deleted. Each generated PNG or WebP (converted with `sips`) was compared pixel by pixel with its brand file resized to the same size (jimp), and viewed beside it on a contact sheet.

| Output                                          | Result                                                                       |
| ----------------------------------------------- | ---------------------------------------------------------------------------- |
| iOS `Contents.json`                             | A universal 1024 entry and a `luminosity: dark` entry                        |
| iOS light                                       | 1024 px, no alpha channel, mean difference 0.25 of 255                       |
| iOS dark                                        | 1024 px, mean 0.34, every pixel opaque. Expo writes it with an alpha channel |
| Android foreground, monochrome, mdpi to xxxhdpi | 108 to 432 px, mean at most 0.33, transparent around the mark                |
| Android legacy `ic_launcher`                    | 48 to 192 px, mean at most 0.23, opaque                                      |
| Android `ic_launcher_round`                     | Same artwork with a circle mask (the differences are the cut corners)        |
| Adaptive XML (both)                             | `@color/iconBackground`, foreground and monochrome                           |
| `colors.xml`                                    | `iconBackground` `#93442C`                                                   |

## Fingerprint (AC05)

`calculateFingerprintHash` from `build-cache.cjs` in the scratch copy (Android with `allArch`, so no device was asked). One byte appended to a brand file, then restored:

| File                            | iOS     | Android                       |
| ------------------------------- | ------- | ----------------------------- |
| `app-icon`                      | changed | changed                       |
| `app-icon-dark`                 | changed | same                          |
| `android-adaptive-foreground`   | same    | changed                       |
| `android-adaptive-monochrome`   | same    | changed (same before the fix) |
| `mark`, `logo` (not referenced) | same    | same                          |

Unchanged files gave the same hash twice, and restored files gave the first hash again.

Seen and not changed (outside this task): the bytes of `apps/mobile/assets/notification-icon.png` are not in the fingerprint either.

## Checks

- The new test failed before the fix (`android ignores ...monochrome.png`) and passed after it.
- `CI=true mise exec -- pnpm run check`: exit 0. Script tests 29 of 29, mobile 54 suites and 376 tests.
- Prettier: clean.
- State: `368297f61de5b0c9f97ccd114ec9f5aa37ec692b`.

## Left for the devices (AC02 to AC04)

This task used no native build, simulator or emulator. The coordinator checked these later; see [review.md](review.md): both development builds made again, the icon on the home screen, settings, app list and notifications, iOS dark and tinted icons, Android themed icons and masks, and saved data after updating in place.
