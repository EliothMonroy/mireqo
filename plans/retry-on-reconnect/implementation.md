# Implementation

State: implemented and verified by the implementer; ready for the tester. Nothing is committed.

## Changes

- `bootstrap/AppProviders.tsx`: `refetchOnReconnect` for queries that ended in a `CatalogError` with code `UNAVAILABLE`, not after a failed next page, and only while the app is active.
- `data/discovery-results.ts`: the error of `useDiscoveryRefresh` ends when any renewal of the browsing context succeeds. Without this, a list or Search showed "Showing previously loaded events ... Retry refresh" for good after the automatic renewal. The same happened before this change when the app returned to the foreground.
- `test/reconnect.test.tsx`: 17 tests with the real providers, routes and data modules. 9 fail on `abcf721`; the other 8 protect against needless requests.
- `architecture.md`: one sentence.

No file is shared with "lost answers" or "lists load ahead", except `architecture.md` with the first. Both use the same `UNAVAILABLE` code, so they fit together; the combination was not run.

## Answers

1. **Wiring.** `expo-network` is installed and `AppProviders` passes its events to `onlineManager`. iOS: `NWPathMonitor` starts with the first listener. Android: a default network callback; "online" is reported after about 250 ms and only once Android has validated the internet connection. Read from the native source. On Android the offline notice was seen on a device earlier (`plans/interests/testing.md`). The online event was never observed on a device, and iOS neither.
2. **Failures.** `retry: false` means that every failed request ends in `status: 'error'`, also when older data stays, so no other state needs covering. Not covered: the refresh of saved events, which is not a query; its message and button stay.
3. **Failed next page.** Left out with one condition (`fetchMeta.fetchMore`): 0 requests instead of one for each loaded page. The person still taps "Retry loading more".
4. **Request storm.** See the table of conditions. Refused (400), unknown (404) and unreadable answers are not repeated. Hidden screens that are still open do retry, once for each failed request. In the background nothing is sent; returning to the app already renewed everything that failed, which tests confirm.
5. **Screen reader and layout.** The states are the ones a tap on Retry gives, with the same polite live regions. The Search field keeps its text and is not replaced. No rule in the specs is broken. If the screen reader is on a Retry button, that button disappears without a tap. On Discover, content above the reader can grow, as at launch.

## Before and after

Real screens and API code, real sockets with added delay, demo rows in memory, 66 events per area, jest-expo on Node 24, Mac. Seconds from the online event, median (worst), n = 5, in turn with "before". "Before" is this code without the request setting. It was watched for 5 s and sent 0 requests.

| Screen                                 | Before                  | After, 100 ms | After, 400 ms | After, 400 ms and 400 kbps | Requests |
| -------------------------------------- | ----------------------- | ------------- | ------------- | -------------------------- | -------- |
| Launch, first event                    | Never by itself, 1 tap  | 0.43 (0.43)   | 1.63 (1.63)   | 1.71 (1.73)                |          |
| Launch, complete                       |                         | 0.55 (0.56)   | 2.05 (2.06)   | 2.28 (2.31)                | 7        |
| Discover on a new date, all 3 sections | Never by itself, 3 taps | 0.23 (0.23)   | 0.83 (0.84)   | 0.93 (0.94)                | 3        |
| See all                                | Never by itself, 1 tap  | 0.25 (0.25)   | 0.85 (0.85)   | 0.94 (1.00)                | 1        |
| Search                                 | Never by itself, 1 tap  | 0.22 (0.23)   | 0.83 (0.85)   | 0.90 (0.90)                | 1        |
| Event Details                          | Never by itself, 1 tap  | 0.22 (0.23)   | 0.82 (0.83)   | 0.84 (0.84)                | 1        |

No ratio is given: "before" lasts until a person presses Retry. After an immediate tap on every Retry button it takes the same time as "after" (within 0.03 s at a load of 10 to 25). Loading itself is not faster. The 400 kbps rows ran at a load of 15 to 34. Two earlier series at loads up to 159 were noisy and are kept as `bench-busy*.jsonl`.

| Condition                                                  | Before          | After                                                                            |
| ---------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------- |
| Nothing failed, 10 changes                                 | 0 requests      | 0 requests                                                                       |
| 10 changes in 10 s, still no connection, 3 failed sections | 0               | 15: one for each section and reconnect; loads at the next real one               |
| 10 changes in 10 s, connection works while online          | 0, stays failed | 3, loaded                                                                        |
| 10 changes in 1 s while an answer takes 2 s                | 0, stays failed | 1, loaded                                                                        |
| See-all list over a hidden Discover, 3 + 1 failed          | 0               | 4, one each                                                                      |
| Failed pull and failed new date together                   | 0               | 7: the 3 sections are asked for twice, because the renewed context replaces them |

## Limits

- A request that is still running when the connection returns, and fails later, is not repeated until the next change.
- If the phone reports "online" before the connection works, that attempt fails and Retry stays. iOS can do this.
- Event Details turns its pull spinner on from code during a refresh over loaded details, which can move the content on iOS (known, `plans/keep-browsing-position/review.md`). This change adds one occasion.

## Checks

- `mise exec -- pnpm run check` through the heavy lock: passed, 427 mobile tests in 58 suites.
- State: `10645af13a1fe5c98466543ad72765cdc1d3c1e3`
- Removing each of the conditions for the error code, the next page and the background made 2, 1 and 3 tests fail.
- No emulator, simulator or phone was used.
