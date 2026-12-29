# Launch screen review

2026-12-28. **Successful.** Mireqo shows its logo on its own background, in light and dark, until the first screen is drawn, on the iPhone and on Android.

Reviewed: all changes against `origin/main` at `cd8d7ac`, new files included. State `cd265fd4459e210feefe76c70abbc4470607f57a`, the one in [testing.md](testing.md).

## Assessment

- **It does not leave too early.** Expo Router first asks the phone to keep the launch screen and hides it one frame after its own navigator is ready. The root layout takes over before that frame, because its effect runs in the same draw. This was read in the installed `expo-router` and `expo-splash-screen` and agrees with the device recordings.
- **Nobody stays on it, except when a read never ends.** Every start that draws `RootNavigator` hides it, also after a failed read. Expo Router's two own pages are drawn without `RootNavigator`: "Unmatched Route" hides it itself, and for `/_sitemap` Expo Router still decides. A read that never ends keeps the logo on screen, where the view was blank before; the plan accepts this risk.
- **The effect cleanup in `RootNavigator` is safe.** `open` never goes back to false, so the cleanup runs only when the navigator is removed. If it is drawn again, the effect runs again. When the app goes to the background during the start, the frame comes at the latest when it returns.
- **Simple and in scope.** One dependency, its settings, and two short effects. The comments explain what the code cannot.
- **Tests are useful.** Each of the three covers another way to fail: leaving too early, staying after a failed read, and staying on a page without the app's layout. The fingerprint test was extended, not copied.
- **Documents agree with the code.** One sentence in `testing.md` quoted an older text of the plan; the reviewer corrected it.

## Findings

None prevents success. Optional:

1. An unknown link shows Expo Router's own black page, and its "Sitemap" link closes a release build. This was so before. Added to `backlog_ideas.md`.
2. A phone with Android 11 or older was not tried. There the package draws the launch screen with a compatibility library instead of the system.

## Checks by the reviewer

The launch screen and `AppearanceGate` tests pass again (4 of 4), and `pnpm run format:check` passes. The full check was not repeated, because only Markdown changed after it passed.

## Delivery

- Commit: `fb48a0e`, pushed to `feat/launch-screen`.
- PR: https://github.com/EliothMonroy/mireqo/pull/65, open and not merged.
- Cleanup: open. The coordinator removes the worktree, its DerivedData and temporary files; the branch stays while the PR is open.
