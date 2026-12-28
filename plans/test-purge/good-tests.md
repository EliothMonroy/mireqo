# Good tests

100 tests, in 70 groups when random orders and rows count once, that caught a mistake while somebody worked, or that fail on a bug that really existed. Found in 110 CI logs and 360 local agent transcripts of the last 30 days, on 2026-12-28. Do not delete one without a better test for the same fault.

## Caught: a rewrite of `newestEventSnapshot` in `saved-event.ts` that brought old dates back. 46 random orders failed in total; the ones named here failed first

- `apps/mobile/src/data/saved-store.test.ts`
  - a known end does not outlive the date it belongs to
  - details seen before never bring an old date back into a saved copy
  - saving again from a newer list takes its date and place and keeps the details that still fit
- `apps/mobile/src/data/saved-store.random.test.ts`
  - saved events keep to the rules in random order 8, 9

## Caught: a wrong call in `event-card.ts` after two branches were joined

- `apps/mobile/src/data/event-card.test.tsx`
  - a newer list gives the date over cached details, for saving and for opening
  - a newer list gives the date over cached details and an earlier preview, for saving and for opening
  - details that are newer than the list are saved whole
  - a list that is older than the last opened one does not bring its date back

## Caught: an 8-hour-old context was used when the areas failed as the app came back

- `apps/mobile/src/test/reconnect.test.tsx`
  - a launch asks for the context of the stored area with the areas › and for a new one when the areas fail just as the app comes back

## Caught: a shared navigation action that worked only once

- `apps/mobile/src/test/reminder-tap.test.tsx`
  - a tap while the app is open leads Back to Discover

## Real bug: fails on the code before the fix of 31 faults (#51)

- `apps/mobile/src/features/event-details/EventDetailsScreen.states.test.tsx`
  - a tapped retry says that it is running, without the pull spinner
  - details on their way are not called missing, and a failure is
  - "Show more" is offered only when there is more
  - removing a saved event offline keeps the page, and it can be saved again
  - an event saved while its details load gets them too
  - saving is not called loading once loading has failed
  - the pull spinner is for a pull, not for a refresh that starts by itself
  - an event that is not saved and gone from the catalog says so
- `apps/mobile/src/features/discover/DiscoverScreen.test.tsx`
  - a problem with Saved is said once, with its retry
- `apps/mobile/src/data/reminders.test.ts`
  - turning off removes the reminders even when saved events cannot be read
  - settings that cannot be opened are reported until they can
  - the reminder of a saved event that cannot be read stays until turned off
  - reminders that need unreadable saved events say so, and trying again loads them
  - turned off and on again without saved events, no reminder is removed late
- `apps/mobile/src/features/search/SearchScreen.behavior.test.tsx`
  - a failed save is reported once, not on every result
  - a catalog that cannot be reached is reported once
- `apps/mobile/src/domain/event-format.test.ts`
  - a moment is written like the other dates, whatever the language of the phone
- `apps/mobile/src/features/saved/SavedScreen.test.tsx`
  - loading saved events is announced as that
  - one unreadable saved event does not hide the others
  - a tapped refresh is announced on its button, and a pull joins it
- `apps/mobile/src/data/saved-store.test.ts`
  - one unreadable row does not hide the others, stays on the phone and can be saved again
  - a removal that could not be stored survives a details refresh and its retry
  - details refreshed under a clock since set back give way to new ones
- `apps/mobile/src/features/event-details/EventDetailsScreen.test.tsx`
  - failed refresh (404) retains newer Saved content and its truthful freshness
  - failed refresh (503) retains newer Saved content and its truthful freshness
  - offline saved summary remains usable, and save failure does not erase it
- `apps/mobile/src/test/settings-navigation.test.tsx`
  - a chosen area that cannot be loaded is not reported as missing
  - an area chosen while the stored one is read again is not lost silently
- `apps/mobile/src/test/reminder-tap.test.tsx`
  - a tap with a list open leads Back to Discover, then out of the app
  - a tap closes an open sheet, which would cover the event
- `apps/mobile/src/features/discover/EventListScreen.states.test.tsx`
  - a failed refresh of an empty list does not speak of loaded events
  - a failed save is reported once, not on every card
  - without saved events, no card says that they are still loading
- `apps/mobile/src/ui/Calendar.test.tsx`
  - drawing the calendar and changing month build no formatter
- `apps/mobile/src/features/settings/SettingsScreen.test.tsx`
  - interests that could not be read are not called unchosen
  - phone settings that do not open are reported
- `apps/mobile/src/domain/saved-event.test.ts`
  - snapshot selection uses successful detail freshness without relabeling or losing full information
- `apps/mobile/src/data/discovery-results.test.tsx`
  - a refresh that made way for another one reports no failure
- `apps/mobile/src/ui/EventCard.test.tsx`
  - an image that failed is tried again for a new address or connection
  - without something to open, the card is text with a heading, not a disabled control
- `apps/mobile/src/data/discovery-session.test.tsx`
  - only messages written for people are shown
  - a phone clock ahead of the API asks once, after midnight there
  - a phone clock behind the API asks once, after midnight there

## Real bug: defects D01 to D04, found by a tester (#51)

- `apps/mobile/src/data/saved-store.random.test.ts`
  - saved events keep to the rules in random order 1, 2, 3, 4, 5, 10, 12, 16, 17, 19, 21, 23, 29, 31, 32, 33, 35, 36, 39, 42, 43, 44, 46, 48, 49, 51, 52, 54
- `apps/mobile/src/ui/Action.test.tsx`
  - a button always carries its visible text as its accessibility label
- `apps/mobile/src/data/saved-store.test.ts`
  - a failed save is stored with the details that arrived meanwhile
  - an unreadable row stays counted until something readable is stored in its place
- `apps/mobile/src/features/event-details/EventDetailsScreen.states.test.tsx`
  - an end time is called not provided only once the details are known
  - an event saved again from a newer list keeps its new date over cached details
- `apps/mobile/src/domain/saved-event.test.ts`
  - a newer date of the event is joined with the newest details, not hidden by them
- `apps/mobile/src/data/reminders.test.ts`
  - an unreadable event whose new save fails keeps its reminder

## Real bug: the second round of D02 (#51)

- `apps/mobile/src/features/event-details/EventDetailsScreen.states.test.tsx`
  - an answer asked for before a newer list was saved adds details, not its date

## Real bug: cards were mounted again (#45)

- `apps/mobile/src/features/saved/SavedScreen.clock.test.tsx`
  - undated cards are not mounted again when the last dated event goes

## Real bug: found on a device (#18)

- `apps/mobile/src/features/discover/EventListScreen.states.test.tsx`
  - an empty list shows its error even when no scroll event says the header is back

## Real bug: backend errors after a lost connection and for odd requests

- `backend:test`
  - a lost database connection is reported and the next query connects again
  - the cause of every 503 is logged without private values
  - requests that Fastify refuses itself get the common error format
  - an area ID with a NUL character is a bad request on every route

## Real bug: the build cache ignored the notification icon

- `scripts:test`
  - a change to any android icon file changes the fingerprint

## Real bug: a script started through a symbolic link did nothing and looked like a pass

- `scripts:test`
  - starting it through a symbolic link does not look like a pass

## Real bug: `stop` started a helper in `android-ui.mjs`

- `scripts:test`
  - stop ends a running helper and does not start one

## Real bug: mistyped steps were accepted by `android-ui.mjs`

- `scripts:test`
  - mistyped steps are refused before anything runs
