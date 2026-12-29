# Current location on devices

By the coordinator on 2026-12-29 with new development builds on the existing devices, the real local API and simulated places.

| Case                                   | iPhone 17 simulator, iOS 27.3                                          | `Medium_Phone`, Android 17                                                |
| -------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Permission question only after the tap | Yes, with Mireqo's text; only "once" and "while using"                 | Yes, with precise and approximate                                         |
| Denied                                 | Message with `Open Settings` (iOS asks only once)                      | Message; asked again after the next tap; then with `Open Settings`        |
| Center of Tultitlán                    | Tultitlán chosen, sheet closes                                         | Same                                                                      |
| Cuautepec                              | Mexico City chosen                                                     | Same                                                                      |
| Outside                                | Monterrey: "closest is Tultitlán, about 680 km away"; its button works | Tlalnepantla: "closest is Mexico City, about 2 km away"; its button works |
| Location off                           | Not tried: without a simulated place iOS answers with the last one     | Message, and choosing by hand works                                       |
| Approximate location                   | Mexico City found from the Zócalo in 1.4 seconds                       | Not shown to work, see below                                              |
| `Open Settings`                        | Opens Settings, but on its main page, see below                        | Seen, not tapped                                                          |
| Dark with text at 200%                 | Not tried                                                              | Readable                                                                  |

- **New permissions in the builds:** on iOS only the text for "while in use"; on Android only approximate and precise location. No "always", motion or background.
- A precise place is found in about 4 seconds on the emulator, and at once on the simulator.
- **Not shown to work: an approximate location on Android.** The emulator has no Wi-Fi or cell location, so the lookup ended with the message after 10 seconds.
- **`Open Settings` on the iPhone** opened the main page of Settings, twice in a row, and not Mireqo's own page. Mireqo opens the address Apple gives for an app's settings, through React Native, as the reminder settings do. Whether a real iPhone does the same is not known. Mireqo's page was there under Apps, and allowing location in it worked.
- **iPhone with location turned off** was not tried. From the code, iOS probably reports it as denied, so the message would be the one with `Open Settings`.
- **Tested code:** the application code of state `1861783e…` in [implementation.md](implementation.md). The first iPhone run was made before D05, which does not touch the iPhone. The approximate run on the iPhone also has the fixes for T1 and T2.
- **Screens used:** the area sheet, opened from Discover.
- Afterwards the stored data was identical to the backup on both devices. The permission, simulated place and phone settings are back to their defaults, and the new development builds stay installed.
