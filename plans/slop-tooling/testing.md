# Testing: Tooling and website

Result: every required check passes. The final assessment is up to the reviewer.

- Base `6771e47`, branch `codex/slop-tooling`, worktree `.worktrees/slop-tooling`, tested on 2026-12-28 with the changes uncommitted.
- Tested code state: `{ git diff 6771e47 -- . ':!plans'; git ls-files --others --exclude-standard -- . ':!plans' | sort | xargs cat; } | shasum -a 256` → `472b0448376cd673417d340a386f32ceaa9da5359859391309fd1f9c966832fe`.
- The only change after the implementer's state is in `apps/website/test/page.test.mjs`: the test now also fails when a preview shows the wrong image or has no alternative text. The old tests caught missing alternative text, and the new ones did not.

## Full check

`mise exec -- pnpm run check` passed on this state: tooling 49 tests, website 10, and the contracts, backend and mobile tests.

## Android helper

Device: the existing `Medium_Phone` emulator, Android 17, started without a window. Its data was kept.

| Step                                                 | Result                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `stop` without a helper                              | Exit 0 and no helper is started. With a helper, its process ends, and Android's own `uiautomator` works again                                                                                                                                                                        |
| `shot`                                               | A valid 1080 x 2400 PNG, with and without a helper. It starts no helper                                                                                                                                                                                                              |
| `ls`, `tap`, `wait`, `tapxy`, `swipe`, `type`, `key` | Work in the launcher and in Settings                                                                                                                                                                                                                                                 |
| `gone`, text on screen                               | Fails with "still shown", also as the first step of a new helper (5 times) and while Settings opens (5 cold starts)                                                                                                                                                                  |
| `gone`, text really gone                             | Passes                                                                                                                                                                                                                                                                               |
| `gone`, screen cannot be read                        | Checked with a temporary copy of the helper that reads nothing for the first 4 seconds, because the emulator never showed this state by itself. The old code passes, although the text is on screen. The new code waits, and then says "still shown" or "nothing labelled on screen" |
| Wrong step, timeout, device or file path             | A clear message and exit code 1                                                                                                                                                                                                                                                      |

A running helper of the old version is replaced by the new one.

## Tools and settings

- **Build cache:** in a scratch copy, each icon, `app.json`, the config plugin and the installed packages change the key of the right platform. App code does not. On the base, the notification icon changed nothing. A missing or unreadable build and a read-only or unreadable cache folder each give one warning, leave no partial copy and keep the earlier entry. Eight processes that share one folder leave only complete entries.
- **Scripts:** `check`, `doctor`, `native` and `android-ui` were started directly, through a symbolic link and from another folder, the first two also through pnpm. A bad option always gives exit code 1. `reset-db` ran only with a stand-in for docker: it needs the confirmation option, stops at the first failure and names a missing docker.
- **pnpm:** a frozen offline install works in a clean copy. `pnpm add` saves `7.0.0`, on the base `^7.0.0`. The lockfile lost only the two removed entries.
- **Lint and format:** both cover the same files as on the base, plus the new ones. The one difference is `apps/mobile/coverage`, which exists only after a manual Jest coverage run. Lint passes with such a folder.
- **App config:** the resolved Expo config lacks only the two removed values and Android's default `screenOrientation`.
- **Bundles:** the exported Android and iOS bundles are the same, byte for byte, with the old and the new Metro and app config. They contain no Worklets code.

## Website

- **Layout:** headless Chromium at 11 window sizes from 320 to 2560 px, light and dark. Every text, image and link keeps its place. Three centred lines have a narrower box around the same text.
- **Keyboard:** 7 stops instead of 8, the same order backwards, and the strip is no stop. The ring of the first and third preview is complete at 320 and 390 px. The arrow keys still scroll the strip from a focused preview.
- **Preview server:** malformed addresses get 400, encoded paths out of the folder 403, missing files 404. It keeps running, and no file outside the folder was served.
- **Pages workflow:** its test command passes in a copy without installed packages.

## Faults put in on purpose

These were all caught in a scratch copy: a missing or empty page file, a wrong or broken link, missing title, description, theme color or style sheet, the strip as a tab stop, no focus style, the workflow publishing the root or not running the page tests, artwork in another format or missing, `--force` skipping steps, Worklets allowed again, and the notification icon missing from the key.

## Limits

- No native build was made. The next build of each platform compiles once.
- The Node fallback for versions before 24.2 was not run.
- Only Chromium was used for the website, and the live Pages deployment was not run.
- Two older weak points are unchanged from the base. On narrow screens, focusing the second preview does not scroll it fully into view, so its right side and that part of the ring stay outside. And looking up a cached build can still stop the command, when another worktree deletes that entry at the same moment or the entry cannot be read.
