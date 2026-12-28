# Implementation: See all starts with the events already shown

## Changes

- `data/discovery-results.ts`: `loadedSection` finds the loaded section of a list. It passes each section's own filters through `listFilters` and `listRequest`, the mapping that See all itself uses, and compares the result with the list's request.
- `data/search-results.ts`: `useSearchList` can use that section as TanStack placeholder data, which never enters the cache. `partial` means that only these events show, also when a renewal has made them older. `loadMore` asks for the first page while the list has none of its own. `total` is `null` while unknown. `stale` now means an older context, so the "Updating results" notice does not appear for events of the same snapshot. Search does not opt in.
- `features/discover/EventListScreen.tsx`: the heading says "Events" until the count is known; card placeholders replace the footer while the list loads. If that fails while the header is out of view, the footer says so (see D1).
- `test/see-all-first-cards.test.tsx` (new): the whole app over a small catalog.

## Answers

1. **What a person sees.** Discover shows two events per section. By the styles (calculated, not measured on a device), the list's header takes about 400 dp and a card about 430, so the first known event fills the event part of a phone's first screen, and the placeholders start below it. The transition hides less than assumed: in react-native-screens 4.26, Android 13 and later fades the new screen in from 50 to 133 ms, then only drifts it by 10% until 450 ms. iOS uses UIKit's own push, taken as 350 ms. See the table for the placeholder time that remains.
2. **Same events, same order.** 1,551 comparisons with the real discovery and search queries on a private PostgreSQL 14 with the demo catalog: 3 areas, 11 moments (around midnight, Friday to Wednesday, and after the last event), every section under every date, Browse Music and 5 sets of interests. No difference. A control pair that should differ did, 33 of 33. The catalog can change between two requests; a new dataset version refuses the old context instead.
   Market, Art and Outdoors have no section, so they load as before, and so does a section without more events than it shows.
3. **Below the known events:** two card placeholders where cards 3 and 4 will come. No count, no "You’ve explored this selection", no button. The heading keeps its line and the first cards stay the same views, so nothing visible should move.
4. **Other situations.** Load-ahead reads the cache, where the list is still pending, so it asks for nothing. Failed or offline: the known events stay with the message, "Try again" and "Load more events", and both load the first page; before, the screen had only the error. A lost answer ends as such a failure (not tested separately). This is what "Offline State" and ui-spec 62 ask for. Reconnecting loads the list with one request. Pull to refresh keeps the events with the "Updating results" notice. A filter shows only a section with exactly that selection, otherwise placeholders. Back and again shows the loaded list without a request.

## Measurements

Real routes, screens and `app.ts` over sockets with added delay; the listing is the harness's in-memory copy. Node 24 and jest-expo on this Mac, not a phone. 24 taps per cell (See all events and Browse Music), alternating before and after, load 4 or less. Median / worst in ms. "New connection" adds the TCP and TLS round trips, as after a long pause.

| Delay                  | First card before | after   | Ratio | Complete page before | after         |
| ---------------------- | ----------------- | ------- | ----- | -------------------- | ------------- |
| 20 ms                  | 50 / 54           | 20 / 25 | 2.5x  | 50 / 54              | 52 / 55       |
| 100 ms                 | 132 / 137         | 22 / 23 | 6x    | 132 / 137            | 134 / 138     |
| 400 ms                 | 440 / 445         | 22 / 24 | 20x   | 440 / 445            | 438 / 445     |
| 100 ms, new connection | 339 / 347         | 24 / 28 | 14x   | 339 / 347            | 342 / 349     |
| 400 ms, new connection | 1,240 / 1,251     | 26 / 36 | 48x   | 1,240 / 1,251        | 1,246 / 1,254 |

Placeholder still visible in place of the first card once the screen has arrived, before the change (after it: 0 everywhere):

| Delay                  | iPhone, after 350 ms | Android 13+, after 133 ms |
| ---------------------- | -------------------- | ------------------------- |
| 20 ms                  | 0                    | 0                         |
| 100 ms                 | 0                    | 0                         |
| 400 ms                 | 90                   | 307                       |
| 100 ms, new connection | 0                    | 206                       |
| 400 ms, new connection | 890                  | 1,107                     |

One request each, before and after. No card changed when the page arrived. Drawing the list screen takes 0 to 3 ms longer.

On a fast connection a person notices nothing. 10x starts between 100 and 400 ms, or at 100 ms with a new connection.

On the Android emulator (see `testing.md`) the best gain is 7.5x, not 10x: the animation takes about 167 ms in both builds. The figures above leave it out.

## D1: a failure below the header was silent

While `partial`, the footer shows the failure with "Retry loading more" (or "Restart list") when the header is out of view, and the header shows it otherwise. Unfreezing the header's notices would have moved the rows down and put the message above the reader, still out of sight.

- Never twice on screen: the footer has the message only when no part of the header is visible.
- The footer's retry is a normal reload of the first page, not a next page, so reconnecting still loads the list after a failed retry.
- The same path covers a refused snapshot, a lost connection, a lost answer after 30 s and a failure after a renewal.
- Screen reader: the footer uses the same `Notice`, a polite live region, which Android announces. Scrolling past the header after a failure at the top can announce it a second time. iOS has no live regions in React Native, as for every notice in the app. Not checked with a screen reader.
- The measured path: product code changed, but a successful opening asks for and draws the same. The device figures were not taken again.

## Checks

`pnpm run check` passed once on the final state (log `check3.log`). State: `9d95bb892aaaec1e1a91deabf41917e8500656c1`.

Faults put in on purpose, each caught: a complete section used, the wrong section, the stale notice always on, the end shown while loading, an invented count, the message always in the footer, the retry as a next page, older events not treated as partial.

## Limits

No device or simulator was used: the transition times come from source code and an assumption, and the layout is calculated. The repository's integration tests were not run (no Docker). Scripts and raw output: `fix-see-all/` in the hunt folder.
