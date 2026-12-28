# App bug fixes: implementation

- Base: `main` at `6771e47`
- Branch: `codex/slop-app-fixes`, worktree `.worktrees/slop-app-fixes`. Nothing is committed.
- All 31 items of [tasks.md](tasks.md) are done. None was skipped.

## What changed and why

### Saved events (`data/saved-store`, `domain/saved-event`)

- **Unreadable row** (probe-4!2). Each stored row is read on its own. A row that cannot be read stays on the phone, and Saved says how many there are. Saving the event again replaces the row.
- **Saving again from a newer list** (sweep-bugs-app!2). The newer date, place and status are taken, and the known details stay. The end time is dropped when the date changed, and the address when the place changed. A list is as old as the moment the API made it.
- **Failed removal** (mob-data-c!3). A details refresh now leaves alone an event whose removal waits for its retry.
- **Clock set back** (mob-data-c!1). A stored time that is still to come counts as old, so new details are kept.
- **Saved during the first request** (sweep-bugs-app!1). Event Details checks the event when the answer arrives, not when the request started.
- **Wrong blame** (probe-4#7). The message no longer says that a change by the person was lost, because it can also be a background refresh.

### Event Details

- The last shown event stays on the page after an offline removal and after its preview expires (mob-details!1, !4).
- While the first request runs, the page says "Loading full details" instead of saying that they are missing (mob-details!5).
- An event that is gone from the catalog is called saved only when it is saved (mob-details!3).
- The card without an action is plain text with a heading, not a disabled control (sweep-bugs-app!10).
- Refresh times use the same date format as the rest (probe-6!3).
- "Show more" appears only when the text has more than five lines. A hidden copy is measured (mob-details!6).

### Refresh and errors on screens

- **Pull spinner** (sweep-dup-app!1, mob-saved#10). Saved and Event Details use `usePullRefresh`, so only a pull shows the spinner. A tapped refresh shows "Refreshing…" on its button, which is disabled and marked busy.
- **One saved error per screen** (mob-ui-b!1, probe-4!3). Discover, lists and Search show it once, below the content. Cards say "Saving is not available" after loading failed.
- **Empty list** (mob-discover!1). It no longer speaks of earlier events, and one failure is one message.
- **Error text** (sweep-bugs-app!7, probe-4#5). Only messages written for people are shown. A cancelled request is not a failure. A refused request says "This list is out of date. Refresh to load it again."
- **Areas** (sweep-dup-app!6, mob-shell!1). The errors use the shared notice, which Android announces. The sheet stays open and shows progress while the stored area is read again.
- **Images** (mob-ui-b!3). A failed image is tried again for a new address or a changed connection.
- **Labels** (mob-ui-b!4, mob-settings!1). Saved says "Loading saved events". Settings says "Could not be loaded" for interests that could not be read.
- **Midnight** (sweep-bugs-app!6). The new day follows the API's clock and is asked for once.
- **Calendar** (mob-ui-a!2). Two formatters are built once instead of about 30 for each draw.

### Navigation and reminders

- **Discover** (sweep-bugs-app!4). `bootstrap/open-discover` returns to the Discover that is already open. A reminder tap and "Explore Discover" use it.
- **Sheets** (sweep-bugs-app!8). `ui/Sheet` holds the shared sheet. A reminder tap closes open sheets first.
- **Reminder states** (probe-4#2). Off removes the reminders even when the saved events cannot be read. On reports the failure, and Try again or the next return to the app loads them again. Reminders that are already scheduled are still kept while saved events load or cannot be read.
- **Phone settings** (probe-4#8). A failure to open them is shown in Settings and in Saved.

`architecture.md` was changed in five passages: midnight, the saved store, saving during a request, the pull spinner and reminders.

### Defects found by the tester

- **D01.** `ui/Action` gives the button an accessibility label equal to its visible text. React Native on Android writes `busy` over the name only when there is no label. `Action` is the only button that uses `busy`; the two loading placeholders already have a label, and other states do not change the name.
- **D02.** `newestEventSnapshot` now joins the event as last seen with the newest details, instead of choosing one whole snapshot by the age of its details. The store uses the same function when an event is saved, so an old date is not written back. In a second round, the cards of Discover, lists and Search (`data/event-card`) got the same rule for saving and for opening: they took cached details without comparing them with the list. An answer that was asked for before a newer list was saved now adds its details and keeps the list's date (`data/event-details`, `data/saved-store`).
- **D03.** An unreadable row leaves the count only when a write has replaced it. Until then its reminder is not touched, also while the event is shown as saved.
- **D04.** "End time not provided" needs loaded details. It is also gone after a failed load, where the page already says that the end time was not downloaded.
- **Observation.** Details that arrive after a failed save are kept for its retry. They save nothing by themselves, and a changed revision still blocks them.

## Tests

Each item has a new or extended test, except probe-4#7: it changes only the words of a message, and a test would repeat them. To confirm them, the test files were run on the source of `main`: 50 tests failed there, and all pass on this branch. Four new tests also pass on `main`, because they protect behaviour that was already right:

- details that arrive after a removal do not save the event again;
- a renewal that fails at midnight is not repeated without end;
- offline, the summary is explained while a request runs;
- a saved event that is gone from the catalog is still called saved.

For the tester's defects, eight new tests failed before the fix: `ui/Action.test.tsx` (D01), one in `domain/saved-event.test.ts`, one in `data/saved-store.test.ts` and one in `EventDetailsScreen.states.test.tsx` (D02), one each in `data/saved-store.test.ts` and `data/reminders.test.ts` (D03), one in `EventDetailsScreen.states.test.tsx` (D04), and one in `data/saved-store.test.ts` (the observation). The tester's two random tests now also let writes of unreadable rows and of reminders' events fail. With the D03 fault put back, both fail.

The second round of D02 added five tests that failed before it: four in `data/event-card.test.tsx` with the real store, and one in `EventDetailsScreen.states.test.tsx`.

"Explore Discover" has no failing run on `main`, because its test calls a new function. It is tested with the real navigator through `useOpenDiscover`, and separately as a tap in Saved.

Some older tests rejected with a plain `Error` and expected its text on the screen. They now reject with `CatalogError`, as the data layer does, because plain text is no longer shown. What they check is the same. The expected text of the refused request and of the refresh time changed with the behaviour.

## Checks

`CI=true mise exec -- pnpm run check` passed (exit 0) on the final state, after the second round of D02: mobile 70 suites and 708 tests, contracts 13, backend 8, website 8, scripts 43. The load was about 4. The state without Markdown is `1d625abb23dcd97bc83aa80fa64c914a64399e52`.

## Limits

- No simulator, emulator or phone was used.
- An event link opened from outside the app does not close an open sheet. Only a reminder tap does.
- An unreadable saved event cannot be removed in the app. It is counted until it is saved again.
- A list carries the API's time and cached details carry the phone's. When the two clocks differ, in either direction, a newer list can count as older than cached details until the difference has passed. The old date can then be shown or saved, and the next refresh of the details repairs it.
- An automatic refresh on Event Details shows no progress when the event is already shown with its details.
- The error on the area screen lost its red text and its filled button, because it uses the shared notice.

## To check on devices

The tester checked most of this list, see [testing.md](testing.md). Still open after the second round of D02:

- Either platform: open an event, so that its details are cached. Move it, refresh Discover, and tap `Save` on the card. Saved and Event Details show the new date, the address stays, and the old end time is gone. The same from a list and from Search, and when the card is opened instead of saved.

The full list:

Both platforms:

- Event Details: a description of just over 200 characters shows "Show more" only when it is cut, also with large text, in landscape and on a tablet.
- Lists, Search and Discover: the saved error below the content is fully visible above the tab bar, and in Search with the keyboard open.
- Saved and Event Details: the card and its buttons look as before.

iOS:

- A tap on "Refresh saved details", "Try again" or "Refresh details" does not move the page, and neither does reopening an event after a minute. A pull shows the spinner until the refresh ends.
- A reminder tap with the area sheet open, and one with the filter sheet open, closes the sheet and shows the event.
- After a reminder tap with a list open, Back and the swipe back lead to Discover and no further.
- VoiceOver reads the title of the Event Details card as a heading and its texts one by one, and "Refreshing…" as busy.

Android:

- After a reminder tap with a list open, the hardware Back goes to Discover, and the next one leaves the app. The same after "Explore Discover".
- A sheet closed by a reminder tap does not come back after Back.
- TalkBack announces an error while areas load, the saved error, and "Refreshing…".
- "Open phone settings" still opens the settings.
