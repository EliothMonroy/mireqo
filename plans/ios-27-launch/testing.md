# iOS 27 launch testing

## Verdict

**Pass**, AC01–AC06.

## Device runs

Development builds made on this host with Xcode 27.3 (27C47, iOS SDK 27.3) and Gradle, installed over the earlier builds without clearing data.

| Check                                                                        | iPhone 17 simulator, iOS 27.3 | Medium_Phone emulator, Android 17 |
| ---------------------------------------------------------------------------- | ----------------------------- | --------------------------------- |
| Cold start loads the app                                                     | Pass, no crash report         | Pass                              |
| Area saved by the earlier build is kept                                      | Pass                          | Pass, with its saved event        |
| Music list, two filters, chips, count                                        | Pass                          | Pass                              |
| Event Details, Save, then back (iOS edge swipe, Android Back) to the filters | Pass                          | Pass                              |
| Search with the software keyboard and submit                                 | Pass, see note 1              | Pass                              |
| Saved event is still there after a restart                                   | Pass                          | Pass                              |
| `mireqo://saved` with the app closed                                         | Pass                          | Pass                              |
| `mireqo://saved` with the app running                                        | Pass                          | Pass                              |
| Dark appearance                                                              | Pass                          | Pass                              |

With the app closed, a development build shows the development launcher first. It keeps the link, and the app opens on Saved once a server is chosen.

Before this change, a build made with the same Xcode stopped at launch on the same simulator.

### Notes

1. The first word typed after the simulator booted arrived as `stch` instead of `sketch`. The next 14 entries were right, three of them typed directly after a cold start. The host was heavily loaded. The cause is not confirmed; the test driver's first use of the keyboard is the likely one.
2. The first Android start logged `Can't perform a React state update on a component that hasn't mounted yet`, from Expo Router's root. It did not return in the next 10 cold starts. It is a known development-only warning ([expo/expo#49378](https://github.com/expo/expo/issues/49378), [expo/expo#50282](https://github.com/expo/expo/issues/50282)). The link code behind it is identical in `expo-router` 57.0.19 and 57.0.32, so this update did not add it. Its banner covers the bottom of the screen until dismissed.

### Not checked

Physical devices, release builds, VoiceOver and TalkBack.

## Host checks

Independent host checks on the uncommitted changes over `19c0bbe`. No simulator, emulator or native build was run for them.

- `CI=true mise exec -- pnpm run check`: exit 0. Tests passed: scripts 8/8, contracts 11/11, backend 5/5, website 8/8, mobile 185/185 in 33 suites. No timeouts (load average about 28–32).
- `CI=true mise exec -- pnpm install --frozen-lockfile`: passed, `pnpm-lock.yaml` unchanged.
- `expo install --check`: dependencies are up to date.
- `expo-doctor` 1.21.9: 20 of 21 checks passed. The one failure is the CocoaPods version check on this host's tools, which does not depend on the package versions.
- The changed versions are exact pins that match the lockfile, and no other direct dependency changed.
- The generated `Info.plist` names `EXExpoAppSceneDelegate`, and `AppDelegate.swift` no longer starts React Native itself.
- `expo-router`'s `fork/useLinking.native.js` is identical in 57.0.19 and 57.0.32.

### Evidence

The 3 screenshots (iOS list with filters; iOS dark appearance; Android list with filters) were removed on 2026-12-28. They are in Git at `6771e47`, in `plans/ios-27-launch/evidence/`.
