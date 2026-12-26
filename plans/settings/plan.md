# Settings plan

Status: approved by the user on 2026-12-25. Product choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Goal

A person can open a Settings tab to change their area, interests and light or dark appearance, and to read what Mireqo is, what it does with their data, and which version they have.

Spec references: high-level section 12; feature spec 8 and steps 17 to 20 of its closing user flow; UI spec sections 3, 53, 54 and 55.

## Existing implementation

- The tabs are Discover, Search and Saved. The specs name Settings as the fourth.
- The area is chosen in `LocationSelector`, a sheet that `AreaGate` opens over Discover and Search. Both show the selector instead of their content until an area is known.
- `/interests` sits above the tabs, and its `Done` returns to the screen it was opened from. Discover has a `Choose interests` / `Edit interests` button.
- All colors come from `useTheme`, which reads React Native's `useColorScheme`. The app follows the phone's appearance and has no choice of its own.
- `mireqo_preferences` stores preferences as key/value rows. `expo-constants`, already installed, gives the app version.
- Neither the app nor the website has privacy information or a contact.

## Behavior

Settings is a fourth tab with three groups. It works without an area and without a connection.

- **Discovery.** Two rows with an arrow, each showing its current value:
  - `Location` shows the area and opens the existing selector. Choosing an area or closing returns to Settings; Discover and Search then use the new area. If the area is not known yet, the row says `Choose an area`. If areas cannot be loaded, the selector shows its existing message and retry.
  - `Interests` shows the chosen names, or `None chosen`, and opens the existing screen. `Done` and Back return to Settings.
- **Appearance.** `System default`, `Light` and `Dark` are listed on the Settings screen. Exactly one is always chosen, and it is `System default` until the person changes it. A choice applies at once to the whole app, including open screens, the tab bar, sheets and the status bar. `System default` follows the phone, also when the phone changes while the app is open.
- **After a restart** the first screen Mireqo draws already has the chosen appearance. The system's own launch screen appears earlier and still follows the phone.
- **About.** An `About Mireqo` row opens a screen with a short description, the notice that events are demonstrations, privacy information and the app version.
- **Failures.** If the appearance cannot be saved, it still applies in this session, with a notice and `Retry saving`. If it cannot be read, or the stored value is unknown, the app follows the phone; a failed read also shows `Retry loading` in Settings. A failed read never keeps the app from opening.

### Privacy text

Checked against the code on 2026-12-25, and corrected on 2026-12-26 with the user's approval to mention backups and the events a person opens or has saved:

> Mireqo has no accounts. Your area, interests, appearance, recent searches and saved events are kept on this phone, and may be included in your phone's own backups.
>
> To show events, the app sends Mireqo's server the area, dates, filters and words you search for, and which events you open or have saved when it updates them. Interests are sent as a category filter, without anything that says who you are.
>
> Mireqo does not use your phone's location. Directions, event links and sharing open other apps or websites, which have their own rules. Event pictures can load from other websites too.

All current demonstration pictures ship inside the app, except one deliberately broken web address; the picture sentence is there because the app supports web pictures. Real event sources or reminders will require reviewing this text.

The implementer confirms each sentence again before delivery. This is plain information, not a legal privacy policy. The app stores will require a published policy before a public release.

## Affected areas

| Area                               | Change                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Backend, contracts, database, jobs | None                                                                                                                |
| `data`                             | An appearance preference in `mireqo_preferences`, reusing the shared preference store logic                         |
| `features/settings`                | The Settings and About screens                                                                                      |
| `app`, `bootstrap`                 | The Settings tab, an `/about` route above the tabs, the area sheet shared with `AreaGate`, and appearance at launch |
| Documents                          | `architecture.md`, `changelog.md` and these records                                                                 |

No new dependency, native configuration or local database migration.

## Risks

- `Appearance.setColorScheme` lasts only until the app closes, so it must be applied at every launch, before the first screen. Expo Router keeps the launch screen up until its navigation is drawn, which may be enough; this needs a device check.
- Going back to `System default` uses the value `unspecified`. On both platforms the new color arrives in a later native event, so tests with a mock cannot prove it.
- On iOS the choice is set on the windows that exist at that moment. Sheets and the area selector need a check.
- On Android a night-mode change can restart the activity. Expo's template declares `uiMode`, which should prevent it; check that position and open screens are kept.
- Reuse the ordered writes and retry in `data/preference-list` instead of adding a third copy.
- Changing the area while Discover and Search are hidden must update them. Earlier work saw blank hidden lists on Android.
- Four tabs leave less width for labels at the largest text size.

## Acceptance criteria

| ID   | Criterion                                                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Settings is the fourth tab on both platforms, opens without an area or connection, and keeps the other tabs' state                    |
| AC02 | The Location row shows the current area; changing it returns to Settings and updates Discover and Search                              |
| AC03 | The Interests row shows the current choices; changing them returns to Settings and updates Recommended For You                        |
| AC04 | Exactly one appearance is chosen; each choice applies at once to every screen, sheet, tab bar and status bar without losing the place |
| AC05 | System default follows the phone, also after Light or Dark was used, and when the phone changes while Mireqo is open                  |
| AC06 | The choice survives a restart, and no Mireqo screen appears first in the other appearance                                             |
| AC07 | Failed reads and saves, and unknown stored values, leave the app usable; failures show a message with a working retry                 |
| AC08 | About shows the description, demonstration notice, accurate privacy information and the version from the app configuration            |
| AC09 | Rows that open something show an arrow; every control has a label, state not shown by color alone, a 48-point target and larger text  |
| AC10 | Saved events, recent searches, the area and interests are unchanged by the update                                                     |

## Not included

Notifications and reminders, onboarding, accounts, a language choice, clearing data, a contact or support form, a hosted privacy policy, and rating or sharing the app.

## Verification

Store, screen and router tests; `CI=true mise exec -- pnpm run check`; an independent tester; then Android and iOS runs by the coordinator on the existing `Medium_Phone` emulator and iPhone 17 simulator only. The device runs cover the phone in light and dark, each choice, restarts, open sheets and the largest text. The phone's own appearance is restored afterwards.
