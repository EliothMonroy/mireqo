# Quick Back implementation

## Change

`react-native-screens` 4.26.0 to 4.26.2 in `apps/mobile/package.json` and `pnpm-lock.yaml`. Nothing else in the lockfile changed version. No source file of Mireqo changed.

The packages of 4.26.0 and 4.26.2 were compared file by file. The differences are the ones named in [plan.md](plan.md#approach).

This is a native change: development builds made before it keep the fault, and a new one is needed for each platform.

## Android

`Medium_Phone`, Android API 37, text size 1.3 as the person using it had set it, with the real local API. A script tapped to open a page, waited, sent the system's Back, and read the screen 1.5 seconds later. The delays were 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4 and 0.6 seconds.

| Journey                | 4.26.0, one round    | 4.26.2, three rounds |
| ---------------------- | -------------------- | -------------------- |
| Settings, Interests    | Empty at 0.05 to 0.4 | Never empty          |
| Settings, About        | Empty at 0.05 to 0.4 | Never empty          |
| Discover, list         | Empty at 0.05 to 0.4 | Never empty          |
| List, event            | Empty at 0.05 to 0.4 | Never empty          |
| Empty screens in total | 28 of 32             | 0 of 96              |

So the fault came every time, and during the whole animation of about 0.45 seconds, not only at 0.2 seconds. On a list opened from Discover the tab bar stayed and only the content was gone.

On the new build also: a page opens again after 24 quick Backs without closing Mireqo; the event page's own button; two Backs 0.02 to 0.35 seconds apart from an event on a list lead to Discover; six times open and Back with 0.1 seconds between. No error in the log. The build was installed over the earlier one, and the database was identical before and after the installation.

`pnpm run android` was not used, because `adb` lists a device that is really an audio program. The build was made with `expo prebuild --platform android` and `./gradlew :app:assembleDebug`.

## iOS

iPhone 17 simulator, iOS 27.3. The build compiled and was installed over the earlier one. A test tool opened and closed a list and an event three times, then Interests and About, with the buttons of the pages and with the swipe from the edge. All pages were shown. The content of the database was identical to the backup afterwards.

`pnpm run ios` ended with an error after the installation: Expo asks macOS to bring the window of the simulator to the front, and that is not allowed for the program that ran it. It has nothing to do with this change, but because of it the build was not kept in the shared build cache.

## Checks

- `expo install --check`: no mismatch.
- `expo export` for iOS and Android: both bundles were made. Run after the review, which had asked for it.
- `pnpm run check`: passed, with 687 mobile tests, on the state `3ea9bc3df00bcb87f94fd39cb39161b703686754`.
