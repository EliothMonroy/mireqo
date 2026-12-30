# Spanish implementation

Base `16129c4`, branch `feat/spanish`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/spanish` (authoritative). Commit and PR are in [review.md](review.md).

## Changes

- `apps/mobile/src/text/`: `language.ts` picks the language, `en.ts` and `es.ts` hold the texts, `index.ts` gives the chosen ones as `t`.
- About 45 files of screens, stores and shared parts take their texts from there. The English did not change.
- `src/domain/names.ts`: Spanish names of areas and categories, which the server sends in English.
- `src/domain/formatters.ts`, `event-format.ts`: dates, times and prices in the chosen language. `clockFormat` (`reminders.ts`) and `dayFormat` (`saved-event.ts`) calculate, so they stay `en-US`.
- `src/bootstrap/useLanguageRestart.ts`: loads the app again when the language changes while it runs (Android).
- `app/(tabs)/_layout.tsx`: the tabs have their own label for VoiceOver, because the navigator adds ", tab, 1 of 4" in English.
- `src/ui/spoken.ts`: on an iPhone, React Native says "radio button, checked", "checkbox", "expanded" and "busy" itself, and only in English. In Spanish Mireqo gives these words. English and Android are unchanged.
- Tab names: size 12 in Spanish, and 10 on screens narrower than 360.
- Largest text: the two choices on Saved wrap, the two buttons on an event page stand one above the other when they do not fit, and some titles and buttons have a limit, as others had already.
- `eslint.config.cjs`: rule `mireqo/text`. On the code before this change it reports 304 places.
- `app.json`, `locales/es.json`, `package.json`, `pnpm-lock.yaml`: `expo-localization` 57.0.2, both languages declared, Spanish location question.
- `apps/backend/src/db/demo.ts`: Spanish demo events, version `demo-v4`. No migration, no change of the API.
- `architecture.md`: section Languages. `backlog_ideas.md`: `Add to calendar`, asked for by the user.

## Checks

- After the move of the texts and before Spanish was added, all 671 mobile tests passed without a changed wording (AC02).
- `pnpm test:integration` passed on 2026-12-29 against the test database.
- `mise exec -- pnpm run check` passed on 2026-12-30 with 687 mobile tests. State: `3be12458c58c8a2296c43c044cb9be0ae6635ee2`.
- Development builds were made for both platforms by the coordinator. Results are in [devices.md](devices.md).

## Limits

- Typing a category's Spanish name as free search text finds only events that contain the word: the server knows its categories in English. The suggestions and filters work.
- A new area or category of the server needs its Spanish name in `domain/names.ts`. Until then it is shown in English.
- The iPhone draws its location question in the language of the whole phone. With Spanish set for Mireqo alone on an English phone, the question stays in English.
- A reminder that Android delivers late is dropped if the language changes in the minutes between its time and its delivery (T2 of the tester). Mireqo already drops a late reminder whose text no longer fits, and cannot tell the two cases apart.
- With the largest text, the word "Recordatorios" in Settings is broken over two lines on the iPhone and on narrow Android phones. It can be read.
- By the reviewer's measurements, the title "Configuración" and the button "Restablecer" are also broken over two lines with large text on iPhones 375 wide or less. No existing simulator shows this. On Android both fit at 320.
- Android too draws its permission questions in the language of the whole phone.
