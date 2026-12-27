# App icon plan

Status: approved by the user on 2026-12-26. Choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Goal

Mireqo shows its own icon wherever the phone shows an app: home screen, app list, app switcher, phone settings and notifications. Today iOS shows an empty icon and Android its default one.

References: [brand guide](../../assets/brand/brand-guide.md) ("App integration handoff") and ui-spec section 94. The specs do not describe an icon.

## Existing implementation

- `assets/brand/` has the approved Open City mark as finished icon files: a 1024 px opaque icon, a dark version, and Android's adaptive and one-color layers with safe margins. Nothing has to be drawn.
- `apps/mobile/app.json` names no icon, so the generated native projects use the defaults.
- The small Android notification icon was added with event reminders and stays as it is.

## Behavior

| Place                                   | Icon                                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| iPhone, light                           | Cream mark on terracotta                                                         |
| iPhone, dark icons                      | Cream mark on the dark surface color (Q01)                                       |
| iPhone, tinted icons                    | Made by iOS from the main icon                                                   |
| Android                                 | Cream mark on terracotta, in the shape the phone uses (circle, square and so on) |
| Android, themed icons                   | The mark in the phone's own colors                                               |
| Android's launch screen (Android 12 on) | The same icon, added by Android itself                                           |

## Approach

- Only `apps/mobile/app.json` changes: `icon`, `ios.icon` (light and dark) and `android.adaptiveIcon` (foreground, one-color layer, `#93442C` background). They point to the files in `assets/brand/`, so there is no second copy.
- No dependency, screen, JavaScript, backend, contract, database or permission change.
- Both development builds are made again once, by the coordinator.

## Not included

- A logo on the iPhone launch screen (Q02), store listings and store images.
- Icons that a person can choose, and a layered Icon Composer (`.icon`) file.
- The unused launcher-badge permissions from the notifications package.

## Acceptance criteria

| ID   | Criterion                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------ |
| AC01 | The generated projects contain the iOS icon and its dark version, opaque, and all three Android layers, each matching its brand file |
| AC02 | The iPhone shows the icon on the home screen in light and dark, in Settings and on a notification                                    |
| AC03 | Android shows it on the home screen, in the app list, in phone settings and with themed icons, and the mark is not cut off           |
| AC04 | Updating in place keeps the chosen area and saved events, and the app opens as before                                                |
| AC05 | Changing an icon file changes the build fingerprint, so a stored build with the old icon is not reused                               |
| AC06 | The full check passes, and the other values in `app.json` are unchanged                                                              |

## Risks

- Phones keep old icons for a while. If an old one stays after the update, restart the simulator or launcher before calling it a defect.
- The files are outside `apps/mobile`. AC01 and AC05 check that Expo reads and tracks them.

## Verification

Implementer: project generation in a scratch copy, comparison with the brand files, fingerprint check and the full check. Tester: the same criteria independently. Coordinator: one build and one run for each platform, on the existing iPhone 17 simulator and the existing `Medium_Phone` emulator itself, after backing up Mireqo's data there.
