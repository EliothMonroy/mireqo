# App bug fixes: review

**Verdict: Successful.**

## Reviewed state

- Base `main` at `6771e47`, branch `codex/slop-app-fixes`, uncommitted, on 2026-12-28.
- Hash without Markdown: `1d625abb23dcd97bc83aa80fa64c914a64399e52`, the state that the implementer's full check and the tester's last round covered. The full check was not run again.
- I read the whole diff with its untracked files, the findings, the specs on Saved, reminders, errors and offline use, and the changed passages of `architecture.md`.

## What I checked

- **Removals.** Nothing brings a removed event back. Details are added only to an event that is still saved, and a removal that waits for its retry blocks them. Details that arrive after a failed save wait for that save's retry and save nothing by themselves.
- **Stored rows.** Their form is unchanged. An event joined from a list and older details has all that `parseSnapshot` asks for. A row that cannot be read is changed only by a save of the same event.
- **Choice of snapshots.** `newestEventSnapshot` always settles on one object, which Event Details needs because it keeps the result while drawing. I ran 20,000 random sets of candidates and clocks in a temporary test, now deleted, and found no exception.
- **Reminders.** Only Off removes reminders without the saved events. A run that is overtaken by On stops before it removes anything.
- **Midnight, navigation and sheets.** The day follows the API's clock and is asked for once. One action leads back to the open Discover for both callers, and both sheets use one component.
- **Texts and states.** They are plain, say what happened and offer the next step. Loaded content stays visible.
- **Accessibility.** Buttons keep their name while busy, notices are announced on Android, and the title of Event Details is a heading.
- **Documents.** The changed passages of `architecture.md` are true. No rule or case was lost.
- **Size and secrets.** The new parts are small and each has a use. There are no secrets, debug output or switched-off checks.

All 31 items and the tester's findings are fixed, with the evidence in [testing.md](testing.md).

## Optional, not required for success

- **R01.** An event that moves to another date and back can keep the middle date. It needs all of this within a few minutes: open the event, save it from a list with the new date, remove it, and save it again from a list with the first date. `newestEventSnapshot` then returns the cached details with their old time, so the store prefers the middle date. I reproduced it in a temporary test. The next refresh of the details repairs it. Keeping the time of the newest candidate would fix it.
- **R02.** In the test "details on their way are not called missing", the check for "End time not provided" cannot fail, because its event has no date. A later test in the same file checks this properly, so the line can go.
- **R03.** The two random tests hold the same small number generator. It can move to `src/test`.

## Known limits

They are listed in [implementation.md](implementation.md#limits) and [testing.md](testing.md#not-verified). None of them blocks the goal. The main ones: no screen reader was run, no real phone, tablet, landscape or release build was used, and a phone clock that differs from the API's can keep an old date until the next refresh.

## Delivery

- `changelog.md` has a new line. No idea was added to the backlog.
- One commit on `codex/slop-app-fixes` with only the files of this lane, pushed, with a pull request against `main`. Its number and the commit are in the pull request itself, so that recording them needs no second commit.
- Not merged.
- The worktree and the branch stay, because the coordinator needs them for the app cleanup that builds on this branch. The simulator, the emulator and the databases were left alone. I created no other resources.
