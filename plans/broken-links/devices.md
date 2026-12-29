# Broken links on devices

By the coordinator on 2026-12-29, on the existing devices, with the final app code (state `63babd74…` in [implementation.md](implementation.md)). The API was not running, so Discover shows its message for a missing connection.

## iPhone 17 simulator, iOS 27.3, release build

| Case                                               | Result                                                      |
| -------------------------------------------------- | ----------------------------------------------------------- |
| Cold start with `/nowhere` and `/events/2024/old`  | Mireqo's page                                               |
| Cold start with `/_sitemap`, and with the app open | Mireqo's page, and the app keeps running. Before, it closed |
| `/nowhere` with Saved open                         | Mireqo's page                                               |
| Dark                                               | Dark colors                                                 |
| Largest accessibility text                         | Everything can be read; the button continues below the edge |
| `/about` and an event link                         | Their own screens, as before                                |

The page scrolls, but scrolling and tapping were not tried on the iPhone: there is no tool for it here.

## `Medium_Phone` emulator, Android 17, installed development build with Metro

| Case                                  | Result                                             |
| ------------------------------------- | -------------------------------------------------- |
| `/nowhere` with Saved open, then Back | Mireqo's page, then Saved again                    |
| `/_sitemap`, then a tap on the button | Mireqo's page, then Discover                       |
| Back from there                       | Leaves the app; the broken page does not come back |
| Dark, and text at 200%                | Readable, whole button in view                     |

A cold start with a broken link was not tried on Android: a development build opens its own launcher first.

On both devices the stored data is identical to the backup made before, the settings are restored and the development build of `main` is installed.
