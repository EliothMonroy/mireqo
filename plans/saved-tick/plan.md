# Saved tick plan

This is the plan approved by the coordinator, copied from the task. Item 4, the virtualized list, was later moved to a separate change, `saved-list`; this change keeps the scroll view, so one changed event still draws every card.

**Goal:** once the Saved tab has been opened, the app must stop redoing all of its date work every second.

**Evidence** (measured on `490e81f`): one `new Intl.DateTimeFormat` costs about 0.49 ms on Hermes/Android, against 0.001 ms to use an existing one. Date work for each one-second tick there: 15 ms with 5 saved events, 104 ms with 20, 709 ms with 100 and 10,988 ms with 1,000. It continues while other tabs are shown.

## Scope

1. Reuse Intl formatters, keyed by locale, options and time zone, in one small domain helper (pure TypeScript, no React Native). Use it in `domain/saved-event.ts`, `domain/event-format.ts` and `domain/reminders.ts`, and in other domain/data hot paths where it is a trivial swap. `planReminders` runs over every saved event on each saved-store publish, so measure that too at 5, 100 and 1,000 saved. Bound the cache only if its keys could be unbounded.
2. Compute each snapshot's sort key once per sort, not in each comparison. The order must stay exactly as today, including `localeCompare`, the "~" and "T" markers, undated last and ties by ID. Prove it with a test that compares the old and new order on many generated snapshots.
3. Do not render Saved each second. Update state only when the result changes: an event changing group or label. Use a timer for the next boundary or a cheap tick, whichever is simpler and right for clock changes, midnight in the event's zone, time zones and the 2^31 ms limit of `setTimeout`. No work while the tab is not focused or the app is in the background; correct content at once on focus and on foreground. Event Details also uses `useEventClock`: keep it correct.
4. Cards must not all render for one changed event, and 1,000 saved events must not mount 1,000 cards. Use React Native's own FlatList or SectionList with memoized rows. Handlers must act on the latest snapshot. Keep headers, notices, the reminder offer, empty states, pull to refresh, the "Refresh saved details" button, accessibility roles and order, the 680 maximum width, spacing, and the scroll position across ticks, tab switches and Past/Upcoming changes.
5. Update the text in `architecture.md` that mentions a one-second clock.

**Out of scope:** the refresh requests (`saved-refresh.ts`), hydration and parsing, images, and EventCard's look.

## Measurements

Intl constructions, card renders and commits for each idle minute; tick, first open, Past/Upcoming switch, return to the tab, one save toggle (with Discover mounted) and the reminder pass, for 5, 20, 100, 1,000 and 5,000 saved. Bad conditions: 5,000 saved, a slowed CPU (`taskpolicy -b`), events that cross a boundary while the tab is hidden, and a device clock that jumps. The device session is arranged by the coordinator; this work only makes sure that the worktree bundles.
