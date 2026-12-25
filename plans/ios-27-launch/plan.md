# iOS 27 launch plan

## Goal

A Mireqo development build made with Xcode 27 opens and works on iOS 27. Android keeps working.

## Existing implementation

An app built with the iOS 27 SDK must adopt the UIScene life cycle, or iOS 27 stops it at launch. Our generated iOS project (Expo SDK 57.0.20) does not adopt it, so a build made with Xcode 27.3 stopped before loading any JavaScript. See [the record of the problem](../discover-list-filters/testing.md#ios-27-launch-problem).

`ios/` and `android/` are generated and ignored by Git, so the fix has to live in `apps/mobile/app.json` and the package versions.

## Approach

- Update `expo` and the Expo packages to the current patch releases within SDK 57, as `expo install --check` recommends. React Native stays at 0.86.3.
- Add `expo-build-properties` and set `ios.enableSceneSupport`. It is the setting Expo provides for SDK 57 in [expo/expo#46664](https://github.com/expo/expo/issues/46664).
- Regenerate the iOS project and rebuild both platforms. No app source, backend or contract change.

## Acceptance criteria

| ID   | Criterion                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------- |
| AC01 | An iOS build made with Xcode 27.3 starts cold on iOS 27.3 and loads the app                                      |
| AC02 | Data saved on the device by the earlier build is still there, and changes survive a restart                      |
| AC03 | On iOS 27.3 these work: Discover, a list with filters, Search with the keyboard, Event Details, Saved, dark mode |
| AC04 | A link opens the app both when it is closed and when it is running                                               |
| AC05 | A new Android build installs over the earlier one, keeps its data, and passes the same short journey             |
| AC06 | The full repository check passes, and `expo install --check` reports no mismatch                                 |

## Risks

- One project reported missing native modules after adopting scenes on SDK 57. AC02 and AC03 would show it, because the app needs SQLite, networking and linking to start.
- If this does not work on SDK 57, moving to SDK 58 needs the owner's approval first.
