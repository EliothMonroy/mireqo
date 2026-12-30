# Spanish plan

Status: approved on 2026-12-29 (Q01 to Q04 in [decisions.md](decisions.md)). Tasks are in [tasks.md](tasks.md), the proposed wording in [texts.md](texts.md).

## Goal

A person whose phone is in Spanish sees all of Mireqo in Spanish, written the way people in Mexico write. Everyone else keeps today's English.

References: high-level-spec section 21 (Minimal Friction, Dates Matter), feature-spec "Errors should use understandable language". The specs name no language.

## Existing implementation

- Roughly 300 texts in about 45 files of `apps/mobile/src`, all English and written where they are used: screens, accessibility labels, error messages of the stores, date and filter names, reminders.
- Dates, times, prices and distances are formatted with `Intl`, always as `en-US`.
- The server sends some texts too: area names ("Mexico City", "Municipality · Estado de México"), the category of an event ("Music"), and the events themselves. The app shows its own words for server errors.
- Search ignores accents already: "música" and "musica" are the same.
- No package for languages is installed.

## Behavior

- **Which language:** the first language in the phone's list that Mireqo has. Any Spanish counts (Mexico, Spain, Latin America). Without one of the two, English.
- **Changing it:** in the phone's settings, for the whole phone or for Mireqo alone where the phone offers that (Android 13 and newer, iPhone). There is no switch inside Mireqo (Q02).
- **While Mireqo is open:** an iPhone restarts the app by itself. On Android Mireqo starts again when it sees a new language, so that no screen mixes both. Area, interests, saved events and recent searches stay.
- **Formats in Spanish:** `28 dic 2026`, `6:30 p.m.`, `$150`, `Desde $90`, `a unos 6 km`. English stays as it is.
- **Areas and categories** are translated in the app: "Ciudad de México", "Toda la ciudad · Todas las alcaldías", "Música". This also works for events that are already saved. A name the app does not know is shown as the server sent it.
- **Events** are not translated. They appear in the language of their source (Q03).
- **Reminders** already scheduled change to the new language the next time Mireqo opens.
- **The iPhone's location question** shows Mireqo's reason in the same language.
- Screen readers read Spanish texts with Spanish labels.

## Approach

- **`src/text/`:** `en.ts` and `es.ts` hold all texts, grouped by screen; texts with a value in them are small functions. `es.ts` must have exactly the shape of `en.ts`, so a missing translation fails the type check. `index.ts` picks the language once per start.
- **No translation library.** Two languages, a handful of values and few plurals do not need one.
- **Package:** `expo-localization` 57.0.2, the version for SDK 57. It tells the phone's languages, and its plugin declares English and Spanish to both systems. It is the only new direct dependency; it brings the small `rtl-detect`.
- **Restart on Android:** `reloadAppAsync`, which is part of `expo` already.
- **`app.json`:** the plugin with `en` and `es`, and `locales` with the Spanish text for the location question.
- **Formats:** one locale constant, `en-US` or `es-MX`, instead of today's fixed `en-US`. Calculations that use `Intl` for math keep their fixed locale.
- **No new English by accident:** a lint rule reports text written directly in a screen.
- **Demo events:** new Spanish texts in `apps/backend/src/db/demo.ts` (Q03). No migration, no change of the API or its contract; a local database needs `pnpm db:seed:demo` again.

Rejected:

- Languages in the API. Only three area names and four categories would use it, and saved copies on the phone would keep the old language.
- Changing the language without a restart on Android. Texts are also kept in stores and constants, so half of a screen could stay in the old language. The change is rare.

## Not included

- The website. A Spanish product page stays in `backlog_ideas.md` and can follow.
- Other languages, translated events, translated store pages.
- New screenshots for the website. They show English and stay correct for English, except for the event names if Q03 is accepted.

## Acceptance criteria

| ID   | Criterion                                                                                                                                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | With the phone in Spanish, no screen, message, label for screen readers or reminder of Mireqo is in English, except names and event texts                                                                              |
| AC02 | With the phone in English, or in a language Mireqo does not have, every text of Mireqo is the same as before; only the demonstration events change, if Q03 is accepted. The present tests pass without changed wording |
| AC03 | es-MX, es-ES and es-419 give Spanish; French followed by Spanish gives Spanish; only French gives English                                                                                                              |
| AC04 | Dates, times, prices, ranges and distances follow the formats above on both platforms, not only in the tests                                                                                                           |
| AC05 | Areas and categories are in Spanish everywhere, also in events saved before; a name unknown to the app is shown unchanged                                                                                              |
| AC06 | Changing the language, also for Mireqo alone, gives one language on every screen and loses nothing that was stored                                                                                                     |
| AC07 | Scheduled reminders are in the new language after the next opening, without doubles                                                                                                                                    |
| AC08 | The iPhone's location question has the Spanish reason                                                                                                                                                                  |
| AC09 | With the largest text, no Spanish text is cut off or covers another, on the narrowest supported phone width                                                                                                            |
| AC10 | A missing Spanish text and a text written directly in a screen both fail the full check                                                                                                                                |

## Risks

- **Spanish is longer,** often by a quarter. The tabs, choice buttons and the calendar are the tight places.
- **`Intl` differs by system.** The iPhone and Android bring their own Spanish formats, such as `p.m.` with another space. Tests on the computer do not show this; the devices do.
- **A large change of many files.** The move of the English texts comes first and changes nothing a person sees, so that the present tests prove it before Spanish is added.
- **Wording.** The user reads the main texts before (Q04) and can correct all others in one file in the PR.
- **Expo's guide describes SDK 58.** What this plan needs was read in the code of 57.0.2.

## Verification

- **Implementer:** the present tests unchanged after the move; tests for the choice of language, formats, areas, categories and reminders in Spanish; the main screens drawn in Spanish; one full check; the backend tests if Q03 is accepted.
- **Tester:** the same criteria independently, with every screen searched for English words that remained, and planted faults.
- **Coordinator:** a new development build for each platform, because of the new package and the texts in `app.json`. One run each on the existing iPhone 17 simulator and `Medium_Phone`. The language is set for Mireqo alone, never for the whole device, which other projects share, and is put back afterwards.
- A real phone and a screen reader by ear stay unverified.
