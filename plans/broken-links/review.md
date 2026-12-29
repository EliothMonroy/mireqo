# Broken links review

2026-12-29. **Successful.** A link that leads to no page shows Mireqo's own page, with a button to Discover, or `Continue` for a new person. No such link closes the app any more.

Reviewed: all changes against `origin/main` at `1d6fcd7`, new files included. State `3f0cc3e02e71aec7fa662be1d4565a367601ad3c`, the one in [testing.md](testing.md).

## Assessment

- **The evidence fits the code.** Without the two tests that the tester added, the files give exactly the implementer's state `63babd74…`. So the app on the devices ran the code reviewed here.
- **The page belongs to the app.** It is inside the root layout and not listed in `RootNavigator`, so it is there before and after onboarding, with the right colors.
- **The button leaves nothing behind.** It first closes the screens above the first one. `popTo` then returns to the tabs, or replaces the first screen when there are none. This was read in the installed `expo-router`.
- **The shared function stays safe.** Saved and tapped reminders use `useOpenDiscover` too. With tabs it does the same as before; without them it leaves one screen less behind. The change is recorded as D05.
- **The list of pages is really gone.** `getRoutes` of Expo Router leaves out `/_sitemap` with `sitemap: false`, and the release build on the iPhone confirms it.
- **Simple and in scope.** One route, one screen made of existing parts, one option, no new package. Backend, contracts, database and stored data are not touched.
- **Tests are useful.** They use the real router and the real `app.json`, and found all six planted faults.
- **Documents agree with the code.**

## Findings

None prevents success. Optional:

1. The comment of `useOpenDiscover` says "nothing behind it, whatever is open now". In two rare cases one screen stays: a list whose address started the app (D06), and one of two events after a tapped reminder. Both are in [decisions.md](decisions.md), and neither is worse than before.
2. An open sheet stays over the page on iOS, as it does over an event link. This was read in the code and not tried.

Not tried on a device: a cold start with a broken link on Android, `Continue`, tapping on the iPhone, and screen readers. Tests cover the first three.

## Checks by the reviewer

The tests for broken links, the launch screen and tapped reminders pass again (28 of 28), and `pnpm run format:check` passes. The full check was not repeated, because only Markdown changed after it passed.

## Delivery

- Commit: `85c45b6`, pushed to `feat/broken-links`.
- PR: https://github.com/EliothMonroy/mireqo/pull/66, open and not merged.
- Cleanup: open. The branch and the worktree stay while the PR is open.
