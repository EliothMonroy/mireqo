# Settings implementation

Base `431bed1`, branch `feat/settings`, worktree `.worktrees/settings`.

## Changes (`apps/mobile/src`)

- `data/appearance.ts`, `data/appearance-context.tsx` (new): the `appearance` row, stored through the unchanged `data/preference-list` as a list of at most one (`["dark"]`). The store's first subscriber calls `Appearance.setColorScheme`, only when the choice differs from what is applied, so `system` at launch makes no call.
- `bootstrap/AppearanceGate.tsx` (new), in `AppProviders`: renders nothing until the first read succeeds or fails, then stays open. The appearance is hydrated first.
- `bootstrap/AreaSheet.tsx` (new): the area selector and its sheet, taken out of `AreaGate`.
- `bootstrap/SettingsExperience.tsx`, `features/settings/{SettingsScreen,AboutScreen}.tsx`, `app/(tabs)/settings.tsx`, `app/about.tsx` (new).
- `app/(tabs)/_layout.tsx`: Settings tab with the `≡` glyph.
- Tests: appearance store, gate, Settings screen, About and router tests. No existing test behavior, Jest setting or `preference-list` behavior changed.
- `architecture.md`, `changelog.md`.

## Decisions within scope

- Tab labels no longer grow with the phone's text size (`tabBarAllowFontScaling: false`), like the icons, so that four fit in the fixed-height bar. Seen at text size 2.0 on Android.
- A gear glyph was avoided because it can be drawn as an emoji.
- The Location row says `Loading…` while the area or the area list is loading. If the area or the list cannot be loaded it says `Could not be loaded`, because an area may be stored. The plan's `Choose an area` is used when none is chosen.

## Privacy text, checked against the code

- Stored on the phone: no account code; the five items are SQLite rows in `mireqo.db`. Android's default app backup and iCloud device backup can also copy that file off the phone.
- Sent to the server: area, date, filters and search words. Interests are a `category` parameter, with no identifier or custom header. Event IDs are also sent to load event details and refresh Saved, which the sentence does not mention. The server turns request logging off and logs only an error code when a request fails.
- No location library or permission is declared in the app's source. Directions and event links use `Linking`, sharing uses `Share`, and pictures can have a web address.

## Checks

- `CI=true mise exec -- pnpm run check` (2026-12-25, bounded at 580 seconds): exit 0. Mobile 45 suites, 269 tests; contracts 11, backend 5, website 8, root scripts 8. Jest printed `did not exit one second after the test run has completed`, then ended.
- An earlier run passed the same tests but had not exited when it was ended from outside after about three minutes. Two later runs of the mobile suite alone exited 0 without the message (31 and 40 seconds).
- Each new test file run alone exits without the message. Jest on `main` is reported to be kept open by a leftover timer, addressed in PR #21; that was not investigated here.
- Existing router tests now log `Route "settings" is extraneous`, because their route lists predate the tab. The coordinator added the tab to those four lists, which removes the message.

- Final state, after the fix for D1 and on `46ca260`: `CI=true mise exec -- pnpm run check` exit 0. Mobile 47 suites, 276 tests; contracts 11, backend 5, website 8, root scripts 22. State without Markdown: `cf6eaa45fc5c3bc0ade783f7c0229dd1265e036f`.

## Not verified

- Backend integration tests (no backend change). Device results are in [testing.md](testing.md).
