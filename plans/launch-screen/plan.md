# Launch screen plan

Status: approved on 2026-12-28 (Q01 to Q03 in [decisions.md](decisions.md)). Tasks are in [tasks.md](tasks.md).

## Goal

When Mireqo opens on an iPhone, the person sees its logo on Mireqo's own background until the first screen is ready. Today the launch screen is empty.

References: ui-spec section 94 (keep the path to useful content short) and the [brand guide](../../assets/brand/brand-guide.md) ("App integration handoff").

## Existing implementation

- iPhone: the generated launch screen is empty, in the system's white or black. When the app's JavaScript starts, it is replaced by a view that stays blank until the stored appearance and area have been read (`AppearanceGate`, `RootNavigator`).
- Android 12 and later: the system shows the app icon in a circle, on white (seen on `Medium_Phone`, light mode, 2026-12-26).
- `assets/brand/` already has the approved artwork: `mireqo-splash-light.png` and `mireqo-splash-dark.png`, 1024 px, transparent.
- Expo Router already asks for the launch screen to stay until its first navigator is drawn. Without `expo-splash-screen` installed, that request does nothing.

## Behavior

| Phone setting | Background | Logo                                |
| ------------- | ---------- | ----------------------------------- |
| Light         | `#F7F3EB`  | Terracotta "m", in the center       |
| Dark          | `#1E211E`  | Cream "m", in the center, same size |

- These are the background colors of Mireqo's own screens, so the first screen follows without a change of background.
- It stays until the first screen is drawn, whether that is Discover, onboarding or an event. No minimum time and no animation.
- It follows the phone. A person who chose the other appearance in Mireqo's Settings still starts with the phone's one, as today.
- Android gets the same design (Q01).

## Approach

- Add `expo-splash-screen` 57.0.12, the version Expo names for SDK 57, to `apps/mobile`. It is the only new dependency.
- Add its plugin to `apps/mobile/app.json`, with the two brand files, the two colors and `imageWidth` 200. The files have wide margins, so the visible "m" is about 120 points wide. No copies of the images.
- The root layout keeps the launch screen, and `RootNavigator` hides it once the first screen is drawn (D04 to D06, corrected during implementation). Expo Router still removes it after an error outside drawing. After an error while drawing, a release build closes, as before.
- No change to `build-cache.cjs`: Expo's fingerprint already includes this plugin's images. AC05 checks it.
- Update `build.md`, `assets/brand/brand-guide.md` and `changelog.md`.
- Backend, contracts, database, worker and permissions are not affected.

Rejected: a small plugin of our own that only edits the iPhone's launch screen. It would avoid the dependency, but the logo would disappear when JavaScript starts and leave the same blank view before the first screen.

## Not included

- The name "mireqo" under the logo (Q02), animations, and a different design for tablets.
- Making the launch screen follow the appearance chosen in Mireqo.
- Making startup itself faster. PR #36 works on that and changes no file of this plan except `changelog.md`.

## Acceptance criteria

| ID   | Criterion                                                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | The generated iOS and Android projects contain both images and both colors, each image matching its brand file                                  |
| AC02 | On the iPhone, a cold start shows the logo in light and in dark, centered and not cut off, then the first screen, with no blank view in between |
| AC03 | The same on Android, with the whole "m" inside the system's circle                                                                              |
| AC04 | It goes away in every start: Discover, onboarding, an event link, no network, and a failed read of the stored area                              |
| AC05 | Changing either image changes the build fingerprint of both platforms                                                                           |
| AC06 | The app icon, the other values in `app.json`, the chosen area and the saved events are unchanged, and the full check passes                     |

## Risks

- **Development builds do not show it faithfully.** Expo says to test the launch screen in a release build, because the development launcher has its own. AC02 to AC04 therefore need one release build for each platform (Q03).
- **Mireqo has never been built for release.** The build can fail, or behave differently, for reasons unrelated to this change. Record such a problem and ask before widening the scope.
- **It now covers the wait for the stored settings.** If a read never ends, the person sees the logo instead of a blank view, still without a way forward. This is no worse than today.
- **Different appearance in Mireqo and the phone:** the logo may change from light to dark just before the first screen. Check it, and record it as a limit unless it is distracting.
- iOS can keep an old launch screen after an update. Restart the simulator before calling it a defect.

## Verification

- **Implementer:** generate both projects in a scratch copy, compare the images and colors, check the fingerprint, add the two images to the existing fingerprint test, and run the full check once.
- **Tester:** the same criteria independently. On the host, also check that the launch screen is released in each start of AC04.
- **Coordinator:** native builds, one at a time, on the existing iPhone 17 simulator and the existing `Medium_Phone`:
  1. Back up Mireqo's data. This comes first because a release build on Android does not let it be read.
  2. Install the release build in place and record cold starts in light and dark, and with the other appearance chosen in Mireqo.
  3. Install the new development build in place, compare the data with the backup, and restore the phone's settings.
