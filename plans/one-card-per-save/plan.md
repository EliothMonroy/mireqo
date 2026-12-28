# One card per save plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

Every event card subscribes to the whole saved store through `useSaved()` in `apps/mobile/src/data/event-card.ts`, so saving one event redraws every mounted card, also those on screens behind the visible one. The skeptic measured, in jest on a Mac: saving in a list with Discover behind it draws 15 cards (6.4 ms) and could draw 1 (0.9 ms). The same kind of fix was accepted for the Saved screen (`plans/saved-rows`, PR #45). Constraints:

1. In `useEventCard`, subscribe with `useSyncExternalStore` to three simple values: this event is saved, the store is ready, loading failed. Not to the whole state.
2. Memoize the card components used on Discover, the event lists and Search where it is needed for the saving to reach them, and keep the callbacks passed to them stable. Do not claim faster typing in Search: that gain is about 0.4 of 2.3 ms.
3. Keep choosing the newest snapshot at the moment of the tap, not while drawing.
4. The same event shown in two places must still update in both.
5. Theme and offline state must stay hooks inside the card, so their changes still reach it.
6. Add a test that counts draws. Do not virtualize anything. No new dependency.
7. Keep it small. If memoizing needs awkward code for little gain, leave that part out and say so.

Do not edit `src/data/discovery-session.tsx`: another agent has it. Measure draws and time in jest before and after, for: saving in a list with Discover behind it, saving on Discover with different events in each section, and saving in Search. State honestly that nobody measured a device and that few cards make no visible difference.
