# Broken links testing

By the tester on 2026-12-29, on the host only. Result: **required verification passes**.

- Base `1d6fcd7`, branch `feat/broken-links`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/broken-links`, nothing committed.
- Tested state: `3f0cc3e02e71aec7fa662be1d4565a367601ad3c` (command in the compute budget). It is the implementer's state `63babd74…` plus two tests; the application code is the same, so [devices.md](devices.md) still applies.
- `mise exec -- pnpm run check` passed on this state: 628 mobile tests in 67 files.

## Criteria

| ID   | Result | Evidence                                                                                                                                                                                                             |
| ---- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass   | Tests, and 19 odd addresses with a temporary test: query, `#`, encoded and wrongly encoded characters, final slash, `/event/extra`, `/saved/extra`, `/(tabs)/extra`, `/Saved`. Devices: cold on iPhone, open on both |
| AC02 | Pass   | Tests for a cold start and with Discover, Saved, a list or an event open. Android: tap, then Back leaves the app                                                                                                     |
| AC03 | Pass   | Tests: Welcome for a new person; the open step with its choices. Also after two links in a row, and when a failed read of the area is repeated and finds a new person                                                |
| AC04 | Pass   | Test with the option from the real `app.json`; `expo config` gives the router `sitemap: false`. Release build on the iPhone                                                                                          |
| AC05 | Pass   | Test with the real root layout; cold start on the iPhone                                                                                                                                                             |
| AC06 | Pass   | Test for the header and the button roles. Colors and large text: devices                                                                                                                                             |
| AC07 | Pass   | Full check; links to existing pages still open their own screen                                                                                                                                                      |

## Shared `useOpenDiscover`

The old and new actions were compared in 17 states: each tab, an open list, `/about`, `/interests` and events above the tabs, and cold starts. With tabs, the result is the same and the tabs keep their state. Without tabs, the new action leaves one screen less behind Discover, never more.

## Added tests

In `broken-links.test.tsx`, two tests hand links over as the phone does. The others use `router.push`, which adds a second page where a real link reuses the open one.

## Planted faults

All six were found, and the files were restored exactly.

| Fault                                         | Failing tests                    |
| --------------------------------------------- | -------------------------------- |
| Button does not first close the screens below | 1, with an event open            |
| `Continue` always goes to Welcome             | 2                                |
| No difference before onboarding has ended     | 3                                |
| Discover is added on top instead of `popTo`   | 8                                |
| `sitemap: true` in `app.json`                 | 2                                |
| Launch screen is never hidden                 | 3, one of them for a broken link |

## Notes, none blocking

- **Open sheet:** a link does not close an open sheet; only a tapped reminder does. On iOS the page should then be hidden until the sheet is closed. Found by reading the code, not tried on a device. Event links have done the same since before this change.
- **New person with an event open:** `Continue` returns to that event, not to Welcome. Back in the event then leads to Welcome.
- **Two events after a cold start, then a reminder:** the first event stays behind Discover, so "nothing behind it" in the comment of `useOpenDiscover` is not always true. Before, both stayed.
- **Two presses in the same instant:** `Continue` can go back one step too far, and `Go to Discover` logs a warning in a development build. Only possible in a test: after one press the page is gone.

## Not verified

- Tapping and scrolling on the iPhone, a cold start with a broken link on Android, and `Continue` on a device. The tests cover the first tap, the start and `Continue` with the real router, so this does not block.
- A cold start with two slashes, `mireqo://nowhere`. The test library drops the host of a first address, so it shows Discover there. With the app open the page appears, and the router reads both kinds of start with the same function.
- VoiceOver and TalkBack.
