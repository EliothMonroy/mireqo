# Implementation: Tooling and website

- Base: `main` at `6771e47`. Branch: `codex/slop-tooling`. Worktree: `.worktrees/slop-tooling`. Nothing is committed.
- The status of each task is in [tasks.md](tasks.md).

## Bugs

| ID                   | Fix                                                                                                              | How it was tested                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| website!4            | The focus ring of a preview link is drawn inside the link, at every width                                        | Headless Chromium at five widths, before and after. No automated test: it would only copy the CSS |
| website!5            | The strip is no tab stop. The three links in it still scroll it                                                  | A page test, and the Tab order in headless Chromium                                               |
| website!1            | The preview server answers 400 to a malformed address                                                            | New `serve.test.mjs`. It failed before the fix                                                    |
| website!2, website!3 | The page test reads the file names from the page and the manifest, and checks the target of each screenshot link | Removing a preview image and changing a link in a copy each fail one test                         |
| scripts-root!1       | `saveExact` is now in `pnpm-workspace.yaml`                                                                      | `pnpm add` in scratch folders: `^7.0.0` with the old `.npmrc`, `7.0.0` with the new setting       |
| scripts-root!2       | `check.mjs` and `doctor.mjs` also run through a symbolic link                                                    | New tests. They failed before the fix                                                             |
| scripts-root!3       | `reset-db.mjs` prints the reason when docker cannot start                                                        | New test. It failed before the fix. It cannot reach docker                                        |
| scripts-root!4       | The lint tests use a decoded path                                                                                | Run by hand in a folder with a space and an accent: the old test fails, the new ones pass         |
| mob-config!1         | The notification icon is part of the Android cache key                                                           | The icon test now covers it. It failed before the fix                                             |
| mob-config!2         | A failed copy into the cache prints a warning, and the command continues                                         | New test. It failed before the fix                                                                |
| scripts-android!1    | `gone` waits until the screen can be read                                                                        | Compiled only. Needs a device                                                                     |
| scripts-android!2    | `shot` saves only a PNG image, and otherwise fails with the text of the device                                   | New test with a stand-in for adb                                                                  |
| scripts-android!3    | `stop` and `shot` do not start the helper                                                                        | New test with a stand-in for adb and its server. It failed before the fix                         |

`android-ui.mjs` now also reads `ANDROID_ADB_SERVER_PORT`, which adb itself uses. The new tests need it to stay away from a real adb server.

## Removals that needed proof

- **`app.json`:** the native projects were generated from the old and the new file and compared. iOS is the same, apart from a random identifier. Android lacks only `android:screenOrientation="unspecified"`, which is Android's default. `expo-system-ui` is still applied.
- **Metro config:** the exported Android bundle is byte for byte the same with the old and the new file.
- **Lockfile:** pnpm removed only the root `typescript` and the mobile `prettier` entries.
- **Website:** full-page images before and after at 320, 390, 768, 1280 and 1920 px, in light and dark. Every image has the same size. At most 312 pixels differ, by at most 12 of 255, at the rounded corners of the previews.

## Checks

- `mise exec -- pnpm run check`: passed on the final state. Tooling 49 tests, website 10, contracts 13, backend 8, mobile 546.
- Code state: `c40e44a69ad49bd202bc16eb756fa8d979cbcb88`. The command prints that `.npmrc` is missing until the deletion is committed; the hash stays the same.
- `Driver.java` compiles with JDK 17, Android SDK 36 and d8.

## Limits

- Not run on a device: every step of `android-ui.mjs` with the changed helper, above all `gone` right after connecting, `tap`, `stop` and `shot`.
- No native build was made. The native fingerprint of both platforms changes, so each platform compiles once more.
- No Node older than 24.2 was available to run the fallback in `check.mjs` and `doctor.mjs`.
