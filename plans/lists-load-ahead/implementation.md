# Implementation: lists load ahead

## Changes

- `apps/mobile/src/ui/nearListEnd.ts` (new): whether a scroll event is within two screens of the end of a list that has left its top.
- `apps/mobile/src/data/search-results.ts`: `useSearchList` returns `loadAhead` (all conditions, read from the query cache and not from the last render) and `loadMore` (the button).
- `EventListScreen.tsx` and `SearchScreen.tsx`: call them from the existing `onScroll`. Search's own `onEndReached` with 0.5 screens is removed, so both lists follow one rule.
- `apps/mobile/src/test/scroll-list.ts` (new): sends a full scroll event to a list.

## Decisions within scope

- **No `onEndReached`.** React Native reports the end once for each content length. A report that comes while loading is not allowed (offline, renewing, at the top) is lost, and the list then waits for a tap. Each scroll event is checked instead. That costs one comparison until the reader is near the end. See D1 for the guard this needs.
- **Never without scrolling, also for a list shorter than the screen.** A first page with a next one always has six cards and a header, about 3,000 dp, so it is taller than a phone's screen. The button covers any other case.
- **Two screens.** A little less than two thirds of a page of six cards, so opening a list, or scrolling by one screen of 800 dp, asks for nothing more.
- A tap and a scroll in the same frame used to be able to start the page twice and cancel the first request. `cancelRefetch: false` prevents it.
- After a failed page only its button asks again. After offline, the next scroll loads; at the very end, where no scroll is possible, the button does.
- "Renewing" is the shared request for a new browsing context, so it covers pull to refresh, "Refresh events" and the return to the foreground.
- `architecture.md` does not describe when a next page loads, so it is unchanged.

## D1: one page for each approach to the end

The tester found that a page which had arrived, but whose rows were not laid out yet, started the next one, because scroll events still had the old content height. `loadAhead` now gets the content size of the scroll event and remembers the size and the number of loaded events when it asks. While the list has more events than then, but the same width and a height within 200 dp (the image of one card), it does not ask again.

`onEndReached` with a distance of two screens was measured as the alternative, and it does not solve this. It reports once for each content height, but the footer changes height when loading starts and ends, and new rows are rendered before they are laid out. A reader who stopped within the first page still got two pages, sometimes three. It would also need a "has scrolled" condition for tall screens, a memory of a lost report, and a subscription to the connection, the renewal and the filter to repeat it. The guard is one remembered value and one condition.

The guard cannot stay closed by a rule of its own:

- It only applies when events were added since the last request. A page dropped by a filter change, or a refresh that shortens the list, leaves it open.
- It belongs to one selection and browsing context.
- Any other height opens it, taller or shorter: short rows, larger or smaller text. Another width opens it, so a turned phone does too.
- Changes of the footer (about 50 dp) do not open it.
- A page with another one after it always has six cards, so its layout adds far more than 200 dp.
- What is left: smaller text that removes, within 200 dp, exactly what the new page adds while that page loads. Then the button does it.

## Tests

One for each rule in `EventListScreen.states.test.tsx` ("Loading ahead") and one in `SearchScreen.behavior.test.tsx`. Three existing tests sent scroll events without sizes, which the native list always includes; they now send complete ones. Search's `endReached` helper scrolls to the end instead of calling the removed prop. No assertion was changed. For D1: the tester's regression test, six sizes after a page arrives, a page dropped by a filter change, and a refresh that shortens the list.

Seven faults were made on purpose. Six made a test fail: loading after an error, offline, during a renewal, twice, at the top, and three screens early. Removing the check for a request in progress failed none, because `loadMore` prevents it too; the check stays to make the rule explicit.

## Measurements

Node/V8, jest-expo development build, real routes, real `app.ts` and sockets, demo rows in memory, proxy with delay. Base `abcf721` and the final code, n = 5 each. Row, header and screen heights are assumed (430, 520 and 800 dp). The simulated reader moves at constant speed and taps as soon as it can, so a real person waits longer before the change.

### With a layout delay

The height that scroll events carry is what the real `VirtualizedList` has rendered, and it arrives 1, 6 or 12 frames of 16 ms later (the tester's reader, copied to `lag.test.tsx`). Alternating rounds. Median (worst) time stopped, ms, 66 events in See all and 56 in Search:

| List    | Link   | Reader     | Frames | Before        | After          |
| ------- | ------ | ---------- | ------ | ------------- | -------------- |
| See all | 100 ms | 1,000 dp/s | 1      | 1,442 (1,459) | 0 (0)          |
| See all | 100 ms | 1,000 dp/s | 6      | 2,837 (2,907) | 0 (0)          |
| See all | 100 ms | 1,000 dp/s | 12     | 4,655 (4,887) | 0 (0)          |
| See all | 100 ms | 3,000 dp/s | 1      | 1,629 (1,711) | 0 (4,923) (a)  |
| See all | 100 ms | 3,000 dp/s | 6      | 3,099 (3,217) | 0 (0)          |
| See all | 100 ms | 3,000 dp/s | 12     | 4,850 (5,476) | 365 (502)      |
| See all | 100 ms | 6,000 dp/s | 1      | 1,662 (1,726) | 0 (0)          |
| See all | 100 ms | 6,000 dp/s | 6      | 3,221 (3,351) | 779 (1,283)    |
| See all | 100 ms | 6,000 dp/s | 12     | 4,981 (7,818) | 2,567 (2,927)  |
| See all | 400 ms | 1,000 dp/s | 1      | 4,099 (8,460) | 0 (0)          |
| See all | 400 ms | 1,000 dp/s | 6      | 5,873 (6,769) | 0 (0)          |
| See all | 400 ms | 1,000 dp/s | 12     | 7,599 (7,873) | 0 (0)          |
| See all | 400 ms | 3,000 dp/s | 1      | 4,318 (4,732) | 0 (0)          |
| See all | 400 ms | 3,000 dp/s | 6      | 5,758 (6,347) | 889 (1,325)    |
| See all | 400 ms | 3,000 dp/s | 12     | 7,667 (8,575) | 2,688 (4,333)  |
| See all | 400 ms | 6,000 dp/s | 1      | 4,358 (5,604) | 1,853 (1,965)  |
| See all | 400 ms | 6,000 dp/s | 6      | 5,861 (5,883) | 3,356 (3,596)  |
| See all | 400 ms | 6,000 dp/s | 12     | 7,731 (7,920) | 5,571 (12,862) |
| Search  | 100 ms | 3,000 dp/s | 1      | 152 (181)     | 0 (0)          |
| Search  | 100 ms | 3,000 dp/s | 6      | 744 (1,127)   | 0 (0)          |
| Search  | 100 ms | 3,000 dp/s | 12     | 1,445 (1,503) | 0 (196)        |
| Search  | 400 ms | 3,000 dp/s | 1      | 2,631 (2,663) | 0 (0)          |
| Search  | 400 ms | 3,000 dp/s | 6      | 3,897 (4,343) | 493 (651)      |
| Search  | 400 ms | 3,000 dp/s | 12     | 4,730 (5,446) | 2,164 (3,276)  |

(a) One run at a load of 24, with 76 scroll events instead of about 290: the test process was stalled. All pages loaded without a tap.

A full read took 10 requests and 39,948 bytes before and after in every run (Search: 9 and 34,354), with 10 taps before and 0 after in See all. A first set of these runs was made on an overloaded Mac (load up to 50, waits of up to 72 s in both versions) and was repeated; it is kept in `overloaded/`.

Extra pages for a reader who scrolls 2.5 screens at 1,000 dp/s and stops within the first page, all runs at 20, 100 and 400 ms:

| Frames | Before | This change | `onEndReached` at two screens |
| ------ | ------ | ----------- | ----------------------------- |
| 1      | 0      | 1           | 1 to 2                        |
| 6      | 0      | 1           | 1 to 3                        |
| 12     | 0      | 1           | 1 to 3                        |

See all and Search gave the same for this change. One page is about 4 KB. No scroll and one screen: 0 extra. With these heights the page is requested after 860 dp.

### With rows laid out at once

The first reader (`read.test.tsx`). "Before" is from the first measurement and "After" was repeated later on the final code, so these rows are not interleaved. Load 7 to 88.

| Case                                     | Before                               | After                                |
| ---------------------------------------- | ------------------------------------ | ------------------------------------ |
| See all, 400 ms / 400 kbps, 1,000 dp/s   | 5,296 (6,046)                        | 0 (0)                                |
| See all, 400 ms / 400 kbps, 3,000 dp/s   | 5,267 (5,715)                        | 186 (490)                            |
| See all, 400 ms / 400 kbps, 6,000 dp/s   | 5,303 (5,327)                        | 2,804 (2,921)                        |
| Search, 400 ms / 400 kbps, 3,000 dp/s    | 3,719 (3,746)                        | 259 (818)                            |
| Search, 400 ms / 400 kbps, 6,000 dp/s    | 4,233 (4,265)                        | 2,401 (2,579)                        |
| Dropped mid-page, 400 ms, 3,000 dp/s     | 4,989, 10 taps, 1 retry              | 445, 0 taps, 1 retry                 |
| Offline, then online, 400 ms, 3,000 dp/s | 4,907, 10 taps                       | 866, 1 tap                           |
| Lost answer (third page), 400 ms         | still waiting after 10 s, 3 requests | still waiting after 10 s, 3 requests |
| 1,000 events, 100 ms, 6,000 dp/s         | 24,751 (27,539), 166 taps            | 765 (2,445), 0 taps                  |
| 1,000 events, 400 ms, 6,000 dp/s         | 75,287 (76,549), 166 taps            | 36,438 (47,316), 0 taps              |

At 20 ms with this reader the first version stopped for 0 ms at every speed, against about 800 before. That was not repeated with the guard.

At 6,000 dp/s on a 400 ms link a page is read faster than one can arrive, however early it is requested. In all runs: no request while offline, no page or event twice, loaded rows never changed, at most one page in progress.

A lost answer has no time limit in the app. That is a separate candidate of the hunt and is unchanged.

Scripts and raw results: `hunt/fix-load-ahead/` (`setup.sh`; `matrix.sh`, `matrix-lag.sh`, `matrix-guard.sh`; `show*.py`; `results*.txt`; `*.jsonl`).

## Not verified

No device: how long layout really takes, real row heights, flings that slow down, drawing of new rows, and screen readers.

## Checks

- `mise exec -- pnpm run check` after D1: passed (mobile 441 tests, backend 8, contracts 13, website 8, scripts 29).
- State covered: `39eb6cd94d0cc5239920fc2ae3237e83ebbc3a87`

## Handoff

Uncommitted in the worktree named in `tasks.md`. Nothing is left running.
