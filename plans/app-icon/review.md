# App icon review

## Verdict: Successful

Reviewed the change on base `06456ea` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- The app configuration points to the approved brand files. Only icon values were added to `app.json`; there is no new dependency, permission or JavaScript change.
- `build-cache.cjs` also changed, which the plan did not expect: without it a new one-color icon would have reused a stored Android build.
- The tester's F1 is fixed: `build.md` now names the app icons instead of all files. F2 and F3 need no change.

## Device runs

By the coordinator on 2026-12-26, with development builds.

| iPhone 17 simulator, iOS 27.3                          | Result |
| ------------------------------------------------------ | ------ |
| Build: no icon warnings; light and dark icons included | Pass   |
| Home screen in light and dark mode                     | Pass   |
| Dark and tinted icon styles                            | Pass   |
| App list in Settings                                   | Pass   |
| Notification                                           | Pass   |
| Update in place keeps the chosen area; the app opens   | Pass   |

| `Medium_Phone` emulator, Android 17                                           | Result |
| ----------------------------------------------------------------------------- | ------ |
| Home screen and app list                                                      | Pass   |
| Themed (one-color) icon on the home screen                                    | Pass   |
| App info in Settings                                                          | Pass   |
| Launch screen                                                                 | Pass   |
| Update in place keeps the area and the saved event (same database); app opens | Pass   |

In dark mode iOS keeps the terracotta icon until the person chooses dark icons on the home screen.

Not verified: an Android notification (its small icon did not change), physical devices, release builds, and upload to the App Store, including whether it accepts the opaque dark icon.

## Follow-ups outside this change

- A changed `notification-icon.png` does not change the build fingerprint either.
