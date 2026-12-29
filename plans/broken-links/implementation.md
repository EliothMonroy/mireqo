# Broken links implementation

Base `1d6fcd7`, branch `feat/broken-links`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/broken-links` (authoritative). Nothing is committed yet.

## Changes

- `apps/mobile/src/app/+not-found.tsx` and `src/features/not-found/NotFoundScreen.tsx`: the page. The route decides where its button leads.
- `apps/mobile/app.json`: `sitemap: false` for Expo Router.
- `apps/mobile/src/bootstrap/open-discover.ts`: `popTo` instead of `navigate`, so that Discover replaces the open screen when there are no tabs (D05). Used by the page and by tapped reminders.
- `apps/mobile/src/app/_layout.tsx`: only a comment, which named `/_sitemap`.
- Tests: new `src/test/broken-links.test.tsx` (12). It gives the router its options from the real `app.json`, which Jest does not read. In `launch-screen.test.tsx`, a broken link replaces the case of `/_sitemap`, a page that no longer exists.
- `architecture.md` and `backlog_ideas.md` (the idea is now built).

## Checks

- `mise exec -- pnpm run check` passed on 2026-12-29: 626 mobile tests. State (`git ls-files … | shasum`, see the compute budget): `63babd7443f52b31592a9f6e1f0c476cec746932`.
- Planted fault: with `sitemap: true`, the test for `/_sitemap` fails.
- No native code changes. The next `pnpm ios` and `pnpm android` compile once more, because `app.json` is part of the fingerprint.

## Limits

- A cold start on the address of a list keeps the list behind Discover (D06), as before.
