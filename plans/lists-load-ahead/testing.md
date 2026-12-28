# Testing: lists load ahead

**Outcome: PASS.** D1 is fixed. One low finding (D2) and two corrections to the PR text are open; none blocks. No device was used.

## Round 2: after the fix of D1

- Product code tested: state `39eb6cd94d0cc5239920fc2ae3237e83ebbc3a87` (hash confirmed). Two tests were added since; product code is unchanged.
- Same environment as round 1. The Mac was busy (load 13 to 127), so single worst values say little.

### D1 is fixed

A reader who scrolls 2.5 screens at 1,000 dp/s and stops within the first page. Extra pages, every combination of 1, 6 and 12 frames of layout delay, 20, 100 and 400 ms, See all and Search:

| Version                       | Runs | Extra pages      |
| ----------------------------- | ---- | ---------------- |
| Main                          | 54   | 0                |
| This change                   | 90   | 1 in every run   |
| `onEndReached` at two screens | 54   | 1 to 3, mostly 2 |

The implementer's reason for not using `onEndReached` is confirmed.

### D2 (low): the first page can start the second one early

While the placeholders are shown the list is short (about 1,360 dp). If the reader is scrolling at the moment the first page arrives, a scroll event with that old height requests the second page at once. The guard has nothing to compare with yet. The unit case is test A in `hunt/test-load-ahead/guard-snippet.tsx`: expected 1 request, received 2. It stays at one page (about 4 KB), because the guard works from then on, and it is the same page the reader would load after about one screen. The PR text says a page that has just arrived never does this.

### The guard

It could not be stuck for good:

- **One short last row, filter on and off, a list left open and reached again, a failure with Retry, a new width or text size, a changed footer:** correct, or at most one page early. A turned phone or a new text size in mid-page can cost that one page.
- **Height unchanged by chance** (smaller text removes what the page added): scrolling stays blocked, the button loads, and loading ahead then goes on. The claim that the button always recovers it holds. New test.
- **A page after Retry** does not start another one, although the footer changed twice. New test. With very large text an error notice could be taller than 200 dp and cost one page; from reading only.
- **Duplicate events removed from a page** still leave rows of more than 200 dp each. By calculation.

**Is the 200 dp rule right?** Yes. It is one remembered value and one condition, and both of its limits are real: a card contains a 200 dp image, and the footer changes by about 50 dp. A rule without the remembered height would have to look at which rows are visible (`onViewableItemsChanged`). It may be simpler, but it measures in rows and not in screens, and it was not tried. No change needed.

### With the new main (6382ed5: #38 and #40)

The change applied without conflicts in a scratch copy, not committed. All 355 mobile tests in the data, UI, Discover and Search folders passed, apart from the D2 case. The lost answer:

- **Sockets, n = 3 each, third page lost, 100 ms, 3,000 dp/s:** the page is asked for again after 8 s and the list completes: 66 events, 0 taps, 7.6 to 7.7 s stopped, exactly one more request. Search gives the same (56 events, 7.6 s). Without #40 it still waited after 15 s.
- **Unit (`lost-merged.test.tsx`):** scrolling while waiting adds nothing; a late first answer changes nothing; with both lost, the error comes after 30 s, scrolling does not ask again, and Retry does; a filter change or leaving cancels both requests.

### Timing sample

Median (worst) time stopped, ms, 3,000 dp/s unless noted, n = 5 each:

| List                | Link   | Frames | Main           | This change   |
| ------------------- | ------ | ------ | -------------- | ------------- |
| See all             | 100 ms | 1      | 1,652 (2,089)  | 0 (0)         |
| See all             | 100 ms | 12     | 4,854 (5,865)  | 210 (480)     |
| See all             | 400 ms | 1      | 4,314 (4,415)  | 0 (347)       |
| See all             | 400 ms | 6      | 5,823 (5,902)  | 1,273 (1,925) |
| See all             | 400 ms | 12     | 8,007 (10,468) | 3,171 (7,952) |
| See all, 1,000 dp/s | 400 ms | 12     | 7,750 (8,641)  | 0 (0)         |
| Search              | 100 ms | 12     | 1,659 (2,313)  | 0 (1,023)     |
| Search              | 400 ms | 12     | 4,128 (5,323)  | 2,023 (3,365) |

With the implementer's reader (rows laid out at once, n = 3): connection dropped 5,285 to 717 with one Retry; offline then online 5,113 to 909 with one tap; 6,000 dp/s at 400 ms 4,470 to 2,228; 1,000 events at 100 ms 46 (841) with no taps (only this change was run). Requests, bytes, events and order were equal in every full read.

A scroll event near the end costs about 3 to 5 microseconds, with 66 or 1,000 rows (main 0.5).

### PR text

The numbers hold within the noise of a busy Mac. To correct:

1. "If an answer from the server never arrives, the list still waits without a time limit" is no longer true once this is on the new main.
2. "A page that has just arrived does not start another one" is not true for the first page (D2).

### Not verified in round 2

Any device. Real layout delay, flings, rotation, split screen, text size and screen readers. `hunt/test-load-ahead/device/SESSION.md` has exact steps for a short Android session; both APKs are built, but the script has not been tried on a device.

### Checks

`mise exec -- pnpm run check`, once, through the heavy lock: passed (mobile 443 tests, backend 8, contracts 13, website 8, scripts 29). State covered: `eda38431cc1c2a41db53c96bc8f8eafeef8c0049`.

Scripts and raw results: `hunt/test-load-ahead/` (`setup2.sh`, `round2.sh`, `r2-*.jsonl`).

### Risk

Low. Until a device run, how it feels on a phone is unknown.

## Round 1: before the fix of D1

Outcome then: one defect (D1). It is fixed; see above. All other tested behaviour passed.

- Base: `abcf721`. Branch `t3/10wh-fix-lists-load-ahead`, uncommitted, in the worktree named in `tasks.md`.
- Product code tested: the state `eae5593a698e55f51f290f8378d68436ac9d294a` (hash confirmed before testing). Only tests were added since.
- Environment: Node/V8, jest-expo development build, real routes, real `app.ts` and sockets, demo rows in memory. No device, no database. Load 3 to 8.

### D1 (medium): a page that has just arrived starts the next one

**What happens.** A page arrives, the request becomes idle, and the list has more rows. The native list has not laid them out yet, so scroll events still carry the old content height. `nearListEnd` says "near the end", `loadAhead` sees an idle query with a next page, and the next page is requested although 2,580 dp are about to be added. It repeats for as long as layout takes longer than a page. `FlatList` renders new rows in batches (50 ms by default) and then lays them out, so the gap should also exist on phones while the list is scrolling.

React Native's `onEndReached` has guards for this: the last row must be rendered, and each content length is reported once. Main's Search used it. This change removed it.

**Expected.** One page for each time the reader comes within two screens of the end.

**Unit reproduction.** Append `hunt/test-load-ahead/regression.txt` to `EventListScreen.states.test.tsx`: expected 2 requests, received 3. It is not in the worktree, so that the suite stays usable.

**Socket reproduction.** The content height is what the real `VirtualizedList` has rendered, and it arrives some frames later. The reader scrolls 2.5 screens at 1,000 dp/s and stops, still within the first page. n = 5 each. Extra page requests in See all:

| Layout delay (16 ms frames) | Link   | Main | This change | With a scratch fix |
| --------------------------- | ------ | ---- | ----------- | ------------------ |
| 1                           | 100 ms | 0    | 2           | 1                  |
| 1                           | 20 ms  | 0    | 2-3         | 1                  |
| 3                           | 20 ms  | 0    | 3-4         | 1                  |
| 6                           | 100 ms | 0    | 3           | 1                  |
| 6                           | 20 ms  | 0    | 4-5         | 1                  |
| 12 (slow phone)             | 100 ms | 0    | 4           | 1                  |
| 12 (slow phone)             | 20 ms  | 0    | 7-8         | 1                  |

Search behaves the same way, within one page of these numbers. Each page is about 4 KB, so the worst case is 32 KB and 48 cards that nobody read. In a full read the total is unchanged (10 requests), but pages come in pairs.

**Effect on claims.** "Someone who stops partway through the first page may load one page (about 4 KB)" is not true with realistic layout: it is 2 or more. The implementer's reader updates the content height in the same step as the data, so it could not show this.

**Direction for a fix (not applied).** Remember the content height at which a page was requested for this list, and do not ask again until the height has grown by at least one card. Comparing for equality is not enough, because the footer changes height between the button and the loading indicator. The scratch version (`proto-fix.patch`) gave one page in every case above and still 0 ms stopped at 100 and 400 ms.

### Confirmed

Before and after, independent reader, layout one frame late, n = 5 each, 66 events (Search 56). Median (worst) time stopped, ms:

| List    | Link   | Reader      | Main          | This change |
| ------- | ------ | ----------- | ------------- | ----------- |
| See all | 100 ms | 1,000 dp/s  | 1,552 (1,566) | 0 (0)       |
| See all | 100 ms | 3,000 dp/s  | 1,542 (1,574) | 0 (0)       |
| See all | 100 ms | flick, rest | 1,561 (1,590) | 0 (0)       |
| See all | 400 ms | 1,000 dp/s  | 4,251 (4,269) | 0 (0)       |
| See all | 400 ms | 3,000 dp/s  | 4,258 (4,272) | 0 (0)       |
| See all | 400 ms | flick, rest | 4,260 (4,263) | 0 (0)       |
| Search  | 100 ms | 3,000 dp/s  | 219 (265)     | 0 (0)       |
| Search  | 400 ms | 3,000 dp/s  | 2,694 (2,741) | 0 (0)       |

Taps in See all: 10 before, 0 after. The reader taps as soon as the rows are laid out. Part of the gain may come from D1's early pages, but the scratch fix also gave 0 at 3,000 dp/s.

- **Equal result (n = 1 per filter).** Same events, order, requests and bytes as main for a full read: all events, Free, Paid, Music, Art with Market, Evening, This Week (200 events per area), and Search "demo" and "market". No duplicates. "Evening" returned every event, because the test server does not apply the time filter.
- **No scroll, one screen:** 0 requests on both.
- **Page on its way (n = 1 each):** a filter change and a return to the foreground gave the same number of requests as main, at most one page at a time. A new day in mid-page aborts it and keeps the number of rows (unit test).
- **Expired context:** "Restart list" appears and scrolling does not ask again. **Leaving** aborts the request.
- **Rows and footer:** loaded rows never moved. The footer changes twice for each page (button, loading, button), as on main.
- **Cost of a scroll event:** about 0.5 microseconds far from the end (as main), 2.9 near it (main 0.5), the same with 66 and 1,000 rows. 60,000 events rendered the screen once, as main. Desktop CPU, not slowed. In a full read the screen rendered 44 to 52 times, against 41 to 47 on main.
- **Positions** (`nearListEnd.test.ts`): before layout, short lists, bounce at both ends, a jump, scroll to top, a turned phone.
- **Spec:** the feature spec's pagination section and UI spec section 59 are met: existing results stay, and the compact indicator is at the end.

### Notes, not defects

- A failed page loaded ahead now shows its polite live-region notice without a tap, so a screen reader may announce it. Loading itself has no live region. The code sets no focus. The button is replaced while loading, so focus on it could be lost, as after a tap on main. From reading the code only.
- On a tall screen (about 1,200 dp, a tablet; `supportsTablet` is on), two screens cover nearly the whole first page, so the first small scroll loads a page. By calculation.

### Not verified

- Device behaviour: how many frames layout really takes, flings, rotation, very large text, tablets, VoiceOver and TalkBack.
- A slowed CPU. A longer layout delay stands in for it.
- An event that moves between pages, and switching tab or area while a page loads.
- The implementer's rows for 6,000 dp/s, 400 kbps, a dropped connection, offline and a lost answer were not repeated over sockets. Offline and failure pass in the implementer's unit tests.

### Tests added

- `EventListScreen.states.test.tsx`: expired context, leaving, new day in mid-page.
- `nearListEnd.test.ts`: eleven positions.

### Checks

`mise exec -- pnpm run check`, once, through the heavy lock: passed (mobile 432 tests, backend 8, contracts 13, website 8, scripts 29). State covered: `f1e4d086149d53f20fdabc2e1f19b3ba6f6b5b0c`. The D1 regression test is not part of it.

Scripts and raw results: `hunt/test-load-ahead/` (`setup.sh`, `matrix.sh`, `x1.sh`, `f0.sh` to `f2.sh`, `show.py`, `*.jsonl`). Do not use `lag-invalid-6-12.jsonl` for delays of 6 and 12: the reader started before layout had settled. `foot.jsonl` replaces it. In `acts.jsonl` the filter case ended early; `acts2.jsonl` replaces it.

### Risk

Medium until D1 is fixed, then low.
