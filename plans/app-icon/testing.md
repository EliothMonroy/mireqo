# App icon testing

Task M02. **Verdict: AC01, AC05 and AC06 pass.** No application defect. Three minor findings below. AC02 to AC04 need devices and were not tested.

Tested state: `368297f61de5b0c9f97ccd114ec9f5aa37ec692b` (the implementer's), base `06456ea`, branch `feat/app-icon`, uncommitted. I changed no code or tests. All generation ran in scratch copies under `/private/tmp`, since deleted; no native build, simulator or emulator.

## Results

| ID   | Result | Evidence                                                                                                                                                                                                                                                                                                                               |
| ---- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass   | `expo prebuild --no-install`, then each image against all four brand files. iOS light and dark and the legacy, foreground and one-color Android images (all five densities) match only their own file (mean difference 0). Light is RGB, dark is RGBA with every pixel opaque. Adaptive XML has all three layers, background `#93442C` |
| AC01 | Pass   | Safe zone: the mark reaches 0.297 of the layer width (safe circle 0.306, circle mask 0.333), so it is not cut. In the older round icon it reaches 0.38 (circle 0.5). Composites with a circle mask looked right                                                                                                                        |
| AC05 | Pass   | Test passes. Changing `backgroundColor` or the foreground path changes the Android hash. Two copies at different path depths gave the same iOS and Android hashes                                                                                                                                                                      |
| AC06 | Pass   | Full check cited from the implementer (same state). Every earlier `app.json` value is unchanged; only icon keys were added                                                                                                                                                                                                             |

Compared with a project generated from the base `app.json`, the change adds only the icon images, `Contents.json`, the adaptive XML and `iconBackground` (the Xcode project differs only in a random ID). Launch screen files are the same.

### Monochrome helper

| Case                                          | Result                      |
| --------------------------------------------- | --------------------------- |
| No `adaptiveIcon`, no `android`, no one-color | Hash made on both platforms |
| iOS, one-color file missing                   | Unaffected                  |
| Android, one-color file missing               | Throws `ENOENT` (F2)        |

Sharing: a first comparison gave different hashes, because `/tmp` is a link to `/private/tmp` and Expo then records `without-push.cjs` with the folder path. With real paths the hashes match. No icon entry holds an absolute path.

### Deliberate faults (test `a change to any app icon file ...`, one at a time, restored)

| Fault                               | Caught |
| ----------------------------------- | ------ |
| Helper not added to the sources     | Yes    |
| Helper reads the foreground instead | Yes    |
| Helper skips Android                | Yes    |
| Dark icon path names a missing file | Yes    |
| Light and dark paths swapped        | No     |

The test checks that named files exist and are tracked, not which file has which role. The comparison above covers that for this state.

## Findings

| ID  | Severity       | Finding                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Low (document) | `build.md` says the key covers "the files it names". It does not cover `./assets/notification-icon.png`: appending a byte left both hashes unchanged. The gap is older than this change; the new sentence claims otherwise. Suggest naming the app icons instead of "the files it names"                                                                                                                                         |
| F2  | Low            | With a wrong `monochromeImage` path, the helper throws `ENOENT` while the build cache is consulted. Expo does not catch it (`build-cache-providers/index.js`), so `pnpm android` would stop. The error names the file and the test catches the mistake; no change needed                                                                                                                                                         |
| F3  | Note           | Apple asks for a dark icon with a transparent background ([Configuring your app icon](https://developer.apple.com/documentation/xcode/configuring-your-app-icon): "Provide your dark app icon with a transparent background so the system-provided background can show through"). The brand dark icon has its own opaque `#1E211E` background, as chosen in Q01. It will show that flat color instead of the system's background |

About the dark icon's alpha channel: an alpha channel fits Apple's guidance above, and Expo keeps it for dark icons on purpose (`withIosIcons.js`). The no-alpha upload rule concerns the large default icon, which has none. I found no Apple statement rejecting an opaque dark icon with an alpha channel, but **acceptance by Xcode and by App Store upload is unconfirmed**: nothing was compiled or uploaded.

## Left for devices

- Both builds: check the Xcode log for asset catalog warnings about the icons.
- AC02: iPhone home screen light, dark and tinted, Settings, a notification.
- AC03: Android home screen, app list, settings, themed icons, launch screen, mask shape.
- AC04: update in place keeps the area and saved events.
