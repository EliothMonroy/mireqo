# Launch screen decisions

On 2026-12-27 the user asked for this plan (relayed by their organizer thread). On 2026-12-28 the user answered Q01 to Q03: "yes to all, but please do not create any new emulators, use the ones already available".

## Questions for the user

All three were answered on 2026-12-28 with the recommendation.

| ID  | Question                                                             | Recommendation                                                                                                                                                        | Alternative                                                                                           |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Q01 | Should Android get the same launch screen?                           | Yes. The package changes Android's launch screen in any case, so the choice is which one it shows. Both phones would open the same way, also in dark mode             | Repeat today's look on Android: the icon in a circle, on white. It needs its own settings and artwork |
| Q02 | Only the "m", or also the name "mireqo"?                             | Only the "m". The brand's launch artwork is made that way, and Android cuts the logo to a circle, where the name would be too small                                   | Add the name on the iPhone only. It needs new artwork                                                 |
| Q03 | May a release build replace Mireqo on both test devices for a while? | Yes. It is the only reliable way to see the launch screen. It is installed in place after a backup, and the development build goes back afterwards with the data kept | Check with development builds only, and leave the real result unconfirmed                             |

## Planner proposals

| ID  | Proposal                         | Reason                                                                               |
| --- | -------------------------------- | ------------------------------------------------------------------------------------ |
| D01 | No fade and no minimum time      | ui-spec section 94: useful content as soon as possible                               |
| D02 | `imageWidth` 200                 | The "m" is then about 120 points wide and stays inside Android's circle (192 points) |
| D03 | Use the files in `assets/brand/` | One approved source, as for the app icon                                             |

## Decisions during implementation, 2026-12-28

| ID  | Decision                                                                      | Reason                                                                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D04 | The app decides when the launch screen goes away, not Expo Router             | The plan was wrong here. Expo Router counts as ready when its own hidden root navigator exists, before the stored appearance and area are read. A test showed the launch screen going away while the app was still blank. The behavior in the plan is unchanged; only its "no JavaScript change" is dropped |
| D05 | The app takes over when its root layout is drawn, not when the file is loaded | Expo Router's page `/_sitemap` is drawn without that layout and never hides the launch screen, so a start on that link would never leave it in a development build (a release build closes there with or without this change, see [testing.md](testing.md#devices))                                         |
| D06 | `setOptions({ duration: 0 })`                                                 | Android always fades for 0.4 seconds otherwise, against D01. iOS does not fade by default                                                                                                                                                                                                                   |

User direction for devices (2026-12-26): use only the existing iPhone 17 simulator and the existing `Medium_Phone` emulator, one of each, with no second copy. Delete temporary copies and unused files.
