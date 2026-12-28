# Testing: See all starts with the events already shown

**Verdict: PASS after one repair.** The first test failed on one defect (D1). It was repaired and tested again, see "D1 after the repair". The delivered state is `9d95bb892aaaec1e1a91deabf41917e8500656c1`. Everything else passed the first time.

First tested state: base `6662c19` plus the uncommitted change (`da506baaf42b128eb871ba34107e8c0e5b0270eb`). Only tests were added since: `c2db68b27bdc97cd7c33dabd1e7958440ec27372`. `pnpm run check` passed once on that state.

## D1 (medium): a failure below the header is silent

1. Discover, "See all events", on a slow connection.
2. Swipe up once, so that the header leaves the screen.
3. The request fails (server error, lost connection, or no answer for 30 seconds).

- **Expected:** a message, as "Never fail silently" (feature-spec, SPEC 12) asks. `6662c19` shows it: the empty list shrinks to its header, with the message and "Try again".
- **Actual:** the placeholders become "Load more events" and "Refresh events", with no message. It appears only on scrolling back to the top. "Load more events" does load the list, and says so if it fails again.

Reproduced in the test environment (also offline) and on Android with both builds. Cause: `EventListNotices` keeps its old content while the header is out of view and the list has items. That used to be impossible before the first page; the borrowed events now count as items, and `EventListScreen` gives the footer a message only for a failed next page. Possible fix: also give the footer the message while `result.partial`.

## D1 after the repair

Tested again by the reviewer, who did not write the repair, on `83aed840900692592e471db17510864de819d562`. A temporary test of 32 cases (since removed) all passed: four failures (failed request, offline before the tap, offline during the request, no answer for 30 seconds), four reading positions (top, last and first offset where the header counts as visible or not, and 700 dp), each with and without a renewal of the browsing context.

- The message is in the visible place exactly once in every case, also after scrolling back and forth.
- "Try again" and "Retry loading more" each send one request, for the first six events and without a cursor, in the renewed context if there is one. Failing again shows the message again; success clears it, and the next page then continues the list.
- With the repair taken out, the test fails.
- All 32 cases passed again on the delivered state, `9d95bb892aaaec1e1a91deabf41917e8500656c1`.

This used a simulated scroll position in the test environment. The repair was not checked on a device.

## Behaviour checked

| Situation                                                                       | Result                                                                                                |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Answer lost: repeat after 8 s, failure after 30 s, "Try again"                  | Pass, new test                                                                                        |
| Offline, network drop during the request, reconnecting                          | Pass, one request                                                                                     |
| New day or return to the app before the page arrives; the old answer comes last | Pass, new test                                                                                        |
| Event gone, cancelled or renamed meanwhile; list now empty                      | Pass, the page replaces the known events (new test; the empty list was checked once)                  |
| Saving a known event, going back at once, opening again                         | Pass, new test                                                                                        |
| Opening a known event before the page, and back                                 | Pass                                                                                                  |
| Filter equal to another section                                                 | Pass, shows that section's events                                                                     |
| Date changed before its section loaded; area changed; double tap                | Pass, never events of another date or area                                                            |
| Search                                                                          | Unaffected, placeholders as before                                                                    |
| Load-ahead                                                                      | Nothing asked for from known events; one page at a time afterwards                                    |
| Count, end of list, "Updating results", offline notice                          | Not claimed early. Recommendations show their count at once, correctly: it comes from the same search |

It uses TanStack's `placeholderData`; nothing is written to the cache, and there is no new state by hand.

## Do sections and lists stay alike?

A test already exists: `verifyDiscovery` in `apps/backend/test/discovery-integration.ts` compares every section and date with the matching list, for all areas. It passed on the test database (port 54330). Four one-sided changes each made that function fail: the order in discovery, the order in search, and cancelled events hidden in either. So no test was added.

It is not part of `pnpm check` or GitHub Actions, so someone must run `pnpm test:integration` after changing either query. The complete integration suite was not run, because it also connects to the development database.

## Android emulator

Medium_Phone (Android API 37, 1080 × 2400), release builds, local test server with 66 events. The builds took turns, 8 runs each per row, computer load 3 to 6. Times come from screen recordings, from the first frame that shows the tap. Median (range), ms; one frame is about 17 ms.

| Delay                  | First event, before | after         | Page complete, before | after               | Placeholders after the title is readable, before | after    |
| ---------------------- | ------------------- | ------------- | --------------------- | ------------------- | ------------------------------------------------ | -------- |
| 20 ms                  | 167 (165–168)       | 166 (161–167) | 151 (149–152)         | 151 (145–151)       | 0                                                | 8 (0–17) |
| 100 ms                 | 167 (165–186)       | 167 (165–168) | 150 (148–172)         | 149 (148–151)       | 0                                                | 8 (0–19) |
| 400 ms                 | 448 (432–450)       | 167 (166–200) | 448 (432–450)         | 450 (433–468)       | 283 (267–298)                                    | 0 (0–16) |
| 100 ms, new connection | 350 (347–368)       | 167 (165–180) | 350 (347–368)         | 349 (332–368)       | 199 (183–201)                                    | 0 (0–18) |
| 400 ms, new connection | 1,251 (1,249–1,284) | 167 (164–168) | 1,251 (1,249–1,284)   | 1,258 (1,234–1,290) | 1,099 (1,084–1,118)                              | 8 (0–17) |

- "Page complete" is when the count is readable. At 20 and 100 ms the page is there before the opening animation ends; the count passes its threshold a frame before the larger card does. The "after" values of 0 to 19 ms in the last column are that same one-frame difference, not placeholders.
- One request in all 80 runs. "New connection" adds two round trips in the server.
- The largest gain on the device is 7.5x, not 10x or more, because the animation takes about 167 ms in both builds. The jest figures (up to 48x) leave the animation out.
- **Does a person notice?** Not at 20 or 100 ms. At 400 ms, or 100 ms with a new connection, 0.2 to 0.3 s of grey boxes disappear: noticeable, but small. At 400 ms with a new connection it is 1.1 s, which is obvious.
- **Looks:** no flicker or jump in light, dark (400 ms) or with text at 200% (400 ms), one recording per build for the last two. "Events" becomes "62 events" in place. Before the change, the header grew and the cards moved down when the page arrived; that jump is gone.

## Risk

Low to medium. Reads only, one request as before, no stored data. The risk is in the states between the known events and the list, where D1 was found, and in the rule that both API queries stay alike.

## Not verified

iPhone, a real phone or mobile network, TalkBack, and the complete integration suite. An emulator on a shared computer with a fixed server delay was used.
