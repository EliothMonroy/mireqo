# Implementation

## Changes

- `data/patient-get.ts` (new): one GET with at most one repeat after 8 seconds and an end after 30.
- `data/catalog.ts`: `request()` uses it. The mapping of answers and errors is unchanged.
- **Saved refresh**: `request()` and `getEventDetails` have a third parameter, `ownLimit`. With it the request takes the old path: one `fetch` with the caller's own signal. The refresh sets it because its second request is a smaller batch, not the same one again.
- `architecture.md`: new section "Lost answers". The specs ask for a clear error with a retry and set no times, so they did not change.
- Two existing tests compared the exact `signal` object that `fetch` receives. Each attempt now has its own, so they check for a signal, and the new tests check that cancelling reaches it.

**Background.** One interval counts seconds instead of two timers or a clock. By the source of React Native 0.86 (`JavaTimerManager.kt`, `RCTTiming.mm`), an overdue interval fires once on return and is then due a full second later. So time away counts as one second at most. With two timeouts, a request suspended from second 2 to second 29 would have failed a second after the return. Discover also starts a new context request on return, as before.

## Case by case against `main`

`main` has only the first attempt, so its outcome is that of the first attempt alone, without a limit. Except in the last rows, the first attempt has no headers within 8 seconds.

| First attempt             | Repeat                   | `main`          | Now                              | Worse?                |
| ------------------------- | ------------------------ | --------------- | -------------------------------- | --------------------- |
| Succeeds                  | Lost or fails, any order | Content         | Content at the same time         | No                    |
| Succeeds                  | Complete earlier         | Content         | Content earlier                  | No                    |
| Succeeds                  | 4xx earlier              | Content         | That error                       | **Yes**, by the rule  |
| Lost                      | Succeeds / 4xx           | Waits for ever  | Content / that error             | No                    |
| Lost                      | Fails / lost             | Waits for ever  | Error at 30 s                    | No                    |
| 429, 5xx, connection lost | Succeeds                 | Error at once   | Content                          | No                    |
| 429, 5xx, connection lost | Fails / lost             | Error at once   | Error when both failed / at 30 s | Same error, **later** |
| 4xx                       | Any, still open          | That error      | That error at once               | No                    |
| Success, body breaks off  | Sent, not complete       | Error at once   | Error at once                    | No                    |
| Any failure before 8 s    | Not sent                 | Error at once   | The same                         | No                    |
| Cancelled by the caller   | Any                      | Cancelled       | Both cancelled at once           | No                    |
| Needs more than 30 s      | Any, not complete        | Content, slowly | Error at 30 s                    | The limit             |

- **Which error.** Every failure (429, 5xx, a lost connection, a broken body, the limit) has the same code and text, "We could not reach the event catalog. Please try again." When both fail, the later failure is passed on, and a person sees no difference. The texts are unchanged.
- **A 4xx of the repeat** differs from the first attempt's success only if something changed between the two, such as a restart of the API, which makes old contexts and cursors invalid.
- **One departure from the literal rule.** When the first attempt's success headers arrive, the repeat is cancelled, so a body of the first attempt that breaks off after that is an error at once, as on `main`. Keeping the repeat would save that case, but both bodies then share a slow link. Measured (n = 1), a launch at 8 kbps with new TLS connections loaded 2 of 5 sections instead of 5, and at 10 kbps took 35.5 s instead of 32.3 s on `main`. A broken body of the repeat does wait for the first attempt.
- **Check.** The random test now also compares its 1,000 orders with the first attempt alone: a success within 30 seconds is never lost and never later, except for a 4xx of the repeat.

Real sockets, the tester's link emulator, 5 runs each, all alike to within 0.02 s:

| Case                                          | `main`         | Before this change | Now            |
| --------------------------------------------- | -------------- | ------------------ | -------------- |
| First OK at 9.0 s, repeat 503, 429 or dropped | Content 9.03 s | Error 8.2 s        | Content 9.03 s |
| First OK at 9.6 s, repeat with a 25 s body    | Content 9.63 s | Error 30 s         | Content 9.63 s |
| First 503 at 8.6 s, repeat OK at 9.2 s        | Error 8.62 s   | Error 8.61 s       | Content 9.23 s |
| First 503 at 9.0 s, repeat 503 at 9.9 s       | Error 9.02 s   | Not measured       | Error 9.92 s   |
| First 503 at 9.0 s, repeat lost               | Error 9.02 s   | Not measured       | Error 30.0 s   |
| First lost, repeat 503                        | Never          | Not measured       | Error 30.0 s   |
| First OK at 9.0 s, repeat 404 at 8.2 s        | Content 9.03 s | Not measured       | Error 8.22 s   |

## Measurements

The tables in this section are from before the changed rule and were not repeated with the whole app. The rule only matters once a repeat is running.

Node 24, jest-expo, real routes, the real `app.ts` with demo rows in memory, sockets through a delaying proxy, at most 5 connections to the host. Load average 2 to 26. Before is `catalog.ts` of `abcf721`. The time is until everything has loaded, or until the error with a retry. "Never" means still waiting after 121 seconds (lost answer) or 60 seconds (others).

One lost answer, 100 ms round trip (before n = 1, after n = 3, median and worst):

| Flow                       | Before            | After (worst) | Requests |
| -------------------------- | ----------------- | ------------- | -------- |
| Launch: areas              | Never             | 8.55 (8.58) s | 7 → 8    |
| First launch: area choices | Never             | 8.23 (8.23) s | 1 → 2    |
| Launch: context            | Never             | 8.66 (8.67) s | 7 → 8    |
| Launch: one section        | Never (others OK) | 8.48 (8.48) s | 7 → 8    |
| First launch: one section  | Never (others OK) | 8.16 (8.16) s | 5 → 6    |
| New date                   | Never             | 8.18 (8.19) s | 3 → 4    |
| New area                   | Never             | 8.40 (8.41) s | 6 → 7    |
| See all                    | Never             | 8.22 (8.24) s | 1 → 2    |
| Load more                  | Never             | 8.14 (8.14) s | 1 → 2    |
| List filter                | Never             | 8.28 (8.29) s | 1 → 2    |
| Search                     | Never             | 8.15 (8.15) s | 1 → 2    |
| Event from a reminder      | Never             | 8.14 (8.14) s | 1 → 2    |
| Pull to refresh            | Never             | 8.37 (8.41) s | 6 → 7    |
| Return to the app          | Never             | 8.40 (8.45) s | 6 → 7    |
| Saved refresh, 5 events    | 15.1 s, error     | 15.0 s, error | 1 → 1    |

"Requests before" is the count of the same flow without a loss.

Other conditions:

| Condition                                          | Before                  | After                                  |
| -------------------------------------------------- | ----------------------- | -------------------------------------- |
| Dead link, 14 flows (n = 1)                        | Never                   | Error with retry at 30.0 to 30.2 s     |
| Answer after 9 s, 14 flows (n = 1)                 | 9.1 to 10.0 s           | 8.1 to 8.7 s, one request more         |
| Dropped in mid-body, 15 flows (n = 5)              | Error in 0.17 to 0.56 s | The same, no request more              |
| Launch, 5 s round trip (n = 1)                     | 25.5 s, 7 requests      | 25.1 s, 7 requests                     |
| Launch, 5 s round trip, TLS, 400 kbps (n = 1)      | 35.3 s, 7 requests      | 35.3 s, 8 requests                     |
| See all, 5 s round trip, TLS, 400 kbps (n = 1)     | 5.2 s                   | 5.2 s                                  |
| 50 saved events, TLS, 5 s and 400 kbps (n = 1)     | 6.2 s                   | 6.2 s                                  |
| 50 saved events, TLS, 0.4 s and 50 kbps (n = 1)    | 8.7 s                   | 8.6 s                                  |
| Body stalls 12 or 20 s after its headers (n = 1)   | 12.2 to 20.6 s          | The same, no repeat                    |
| Body stalls 35 s (n = 1)                           | 35.3 to 35.6 s          | **Error with retry at 30.3 to 30.4 s** |
| All pooled connections dead, new ones work (n = 1) | Never                   | Error with retry at 30.1 s             |
| 5 section answers lost together (n = 1)            | Never                   | Error with retry at 30.1 to 30.4 s     |

At 20, 100 and 400 ms (n = 5, 15 flows each) every request count is the same, and the medians differ by at most 16 ms in either direction.

A first run of "dropped in mid-body" dropped nothing, because of a mistake in the harness. It was repeated; the numbers are from the repeat. Scripts and raw output: `hunt/fix-lost-answers/` (`run.sh`, `table.py`, `gen/`).

## Server load

- Nothing is added while headers arrive within 8 seconds. The API stops its own database statements at 2 seconds and answers 503, normally long before second 8. So a repeat means a lost answer, a very slow link, or an API that is stalled or has a long queue.
- The worst case is 2 requests instead of 1, never more: Query has `retry: false`, and there is one repeat per request. Discover sends at most 5 at once, so 5 extra. When the API is stalled, it can get up to twice the requests from second 8. With 50 clients and every answer taking 9 s, the tester measured 350 requests growing to 685; a run with the changed rule sent 620. In both, no request failed and nobody waited longer.
- That is acceptable because they are small reads, and a person who presses a retry or pulls to refresh causes the same request. When one is answered the other connection is closed, although a query already running is not stopped.
- For today's single local API no further limit is needed. With many users a random delay would spread the repeats.

## Limits

- **Several answers lost at once.** Android allows 5 requests to one host. If all 5 are lost, the repeats wait behind them and the screen ends with the error at 30 seconds.
- **Dead connections.** With HTTP/1.1 the repeat uses another connection, but that can be an idle one that is dead too. Then the error comes at 30 seconds, and the cancelled connections are closed.
- **HTTP/2, not verified on a device.** The API is plain HTTP/1.1 today. Expo's fetch uses OkHttp 4.9.2 on Android, which shares one HTTP/2 connection for a host. It checks for a dead one only after a stream timeout, and React Native sets all timeouts to 0. So by the source, the repeat and also a later retry would use the same dead connection until the system closes it. The error at 30 seconds still comes. On iOS, URLSession decides and its source is closed. Look at this again before a server with HTTP/2 is used.
- **Very weak links.** A request that needs more than 30 seconds worked before, slowly, and now ends with the error. The launch decides, because its five sections share the link: it loads completely down to between 3 and 4 kbps, or between 6 and 8 kbps with new TLS connections (800 ms round trip). At 3 kbps `main` shows all sections after 39 s; now 1 of 5 loads and 4 show the error. One list page alone loads down to 1.1 kbps. A round trip above about 10 seconds on a new TLS connection fails too, by calculation.
- **Five stalled sections hold the queue.** With sections answering at 9 to 13 s, an event opened at 8.5 s loads in 2.9 s instead of 0.9 s, because the five repeats wait before it.
- Not measured: Hermes, a device, a real radio, real suspension. The background tests use a model of React Native's timers.

## Checks

- `CI=true mise exec -- pnpm run check`: exit 0. Mobile 59 suites and 464 tests. State covered (Markdown excluded): `6f0f4e181aae2d9bcf5d0fd1c8ff3416a965cb76`.
- 54 new tests: 34 in `data/patient-get.test.ts` and 20 in the tester's `data/patient-get.random.test.ts`, which got the comparison with `main`.
- Faults made on purpose: ten before the changed rule and seven for it, each caught.
- Not run: any device, and the integration tests, because no backend code changed.
- Scripts and output of this round: `hunt/fix-lost-answers-r2/`. Nothing was left running.
