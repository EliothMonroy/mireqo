# Testing

## Second round: the changed rule

Independent tester, 2026-12-27, state `6f0f4e181aae2d9bcf5d0fd1c8ff3416a965cb76`. **Result: PASS.** No test or product code changed, so the full check was not repeated: `implementation.md` records it for this state. The first round follows below; its first finding is fixed.

- **Cases**, real sockets, n = 5, against main and the previous version: first answer at 9.0 s with 503, 429 or a broken body from the repeat gives content at 9.03 s, as on main (before: error at 8.2 s). The other measured rows of the case table hold too.
- **50,000 random orders**: each ends once, no timer, no unhandled rejection. All 16,662 orders with a cancellation ended no later than it.
- **Worse than main**, every kind found:
  1. A 4xx of the repeat replaces a success of the first attempt. This is the accepted rule.
  2. New, very rare: the repeat's 404 has headers but its body stalls. The first attempt is already cancelled, so a success at 9 s becomes an error at 30 s. The random test does not report it, because it accepts any error after a 404 of the repeat.
  3. An error of the first attempt after 8 s appears later, at 30 s at the latest.
  4. An error of the first attempt can become the 404 of the repeat, which has another text for an event.
  5. Anything complete only at 30 s or later is an error at 30 s.
- **Overload model**: the 145 failures at 900 ms per query are **not** fewer (main 0). They come from the 30 s limit and the added queue, not from the changed rule. Requests with 9 s answers: 350 → 666, last client 28.0 s in both. Today's API cannot form this queue.
- **Weak links**, launch, 800 ms round trip, n = 3, sections loaded:

| Link   | Main, plain / TLS | Previous, plain / TLS | Now, plain / TLS |
| ------ | ----------------- | --------------------- | ---------------- |
| 3 kbps | 5 / 5             | 1 / 0                 | 1 / 0            |
| 4 kbps | 5 / 5             | 5 / 1                 | 5 / 1            |
| 8 kbps | 5 / 5             | 5 / 5                 | 5 / 5            |

Times differ from the previous version by at most 0.1 s.

- **Whole app, one lost answer**, n = 5, median (worst): areas 8.56 (9.09) s, section 8.46 (8.46) s, list 8.16 (8.20) s, details 8.13 (8.16) s, one request more each.
- **Whole app, other flows**, with the implementer's harness: lost answer in 14 flows 8.2 to 8.7 s (n = 5, worst single run 9.3 s); dead link in 14 flows error at 30.0 to 30.9 s (n = 1); answer after 9 s 8.1 to 8.7 s against 9.1 to 10.1 s (n = 1); broken body the same as main (n = 5); launch at a 5 s round trip 25.1 s against 25.6 s (n = 1).
- **Normal links**, 20, 100 and 400 ms, 15 flows, n = 5: every request count is the same as on main. Medians differ by -74 to +110 ms in both directions, at a load average of 30 to 57, so these times are only a rough check.
- **PR text**: corrected the run counts, 685 to 620 to 670 requests, 10.0 to 10.1 s, and added the overload model and the stalled 404.

# First round

Independent tester, 2026-12-27. Base `abcf721`, branch `t3/10wh-fix-lost-answers`, uncommitted. Product code is the state `1a2ddb62051e5433fa954606a541ffe6ebe49578`; one test file was added after it.

**Result: PASS against the plan.** Three limits below make some rare cases worse than `main`. The first is a rule of the plan, so it needs a decision and not only a fix.

## How

Node 24, own link emulator with real sockets (fair sharing of a slow link, headers before the body), 5 connections per host, the real `app.ts` with demo rows. The mount of the app and the demo rows come from the earlier harness. "Main" is `catalog.ts` of `abcf721`. Load average 3 to 6. No device.

## Before and after, whole app, n = 5, 100 ms round trip

"Never" is still waiting after 60 seconds, in 5 of 5 runs.

| One answer lost | Main  | After: median (worst) | Requests | No loss: main / after |
| --------------- | ----- | --------------------- | -------- | --------------------- |
| Launch: areas   | Never | 8.57 (9.07) s         | 7 → 8    | 0.56 / 0.55 s         |
| Launch: section | Never | 8.45 (8.45) s         | 7 → 8    | 0.57 / 0.55 s         |
| See all         | Never | 8.16 (8.18) s         | 1 → 2    | 0.17 / 0.16 s         |
| Event           | Never | 8.13 (8.13) s         | 1 → 2    | 0.13 / 0.12 s         |

## Worse than main

1. **An error from the repeat discards a first request that would have succeeded** (low to medium). First answer at 9.0 s, repeat answered with 503 or 429 at 8.2 s, or broken off in its body: main shows content at 9.03 s, now an error at 8.2 s (5 of 5). If the repeat sends headers and then a slow body, the first request is cancelled too: main 9.6 s, now an error at 30 s (5 of 5). The plan makes every HTTP answer final. Suggestion, not tried: while the other attempt is open, let an answer of 429 or 5xx wait for it.
2. **Slow links that work** (low). See the next section.
3. **Five open repeats fill the queue** (low). With sections answering at 9 to 13 s, an event opened at 8.5 s loads in 2.9 s instead of 0.9 s.

## Slowest link

Bytes on the wire: areas 676, context 824, event 1,148, section 2,349, list page 3,912, search page 4,024, reload of 30 events 13,610. Round trip 800 ms. A new TLS connection is counted as 4,000 bytes.

| Answer                     | Loads down to, plain HTTP | With a new TLS connection |
| -------------------------- | ------------------------- | ------------------------- |
| Areas, context             | about 0.2 to 0.3 kbps     | areas about 2 kbps        |
| Event                      | 0.3 kbps                  | about 2 kbps              |
| Section                    | 0.7 kbps                  | above 2 kbps              |
| List page, search page     | 1.1 kbps                  | above 2.6 kbps            |
| Reload of 30 events        | 3.8 kbps                  | about 5.6 kbps            |
| **Launch, all 5 sections** | **between 3 and 4 kbps**  | **between 6 and 8 kbps**  |

The launch decides, because five sections share the link. `implementation.md` gives about 1.2 kbps, which is right only for one list page. At 3 kbps main shows all sections after 39 s; now 1 of 5 loads and 4 show an error with a retry. An ordinary 2G link is several times faster, so this needs a very weak or crowded connection. A steady body of 28 s loads, one of 33 s fails.

Total time is acceptable for answers of at most 14 KB. A limit on silence would be more exact, but on the phone the app reads the body in one call that reports no progress. If the limit is to be softer, a new period of 30 s from the headers is the smaller change (not tried).

## Other checks

- **Races**: both answers within 60 ms, and headers 40 ms after the repeat was sent: one result, 5 of 5.
- **Cancelling**: 50,000 random orders of answers, failures and cancelling with fake time: each ends once, within 30 s, with at most two requests, no timer, no listener and no unhandled rejection. 1,000 of them are now a test, `data/patient-get.random.test.ts`. In the whole app, leaving a list or unmounting at 2 s and 8.6 s closed every socket, sent nothing later and logged no error.
- **Background**, own model of the timers in React Native 0.86: 10 minutes away at 7 s, 7.95 s and 29 s, and three times in one request. The request ends after 29.0 to 30.4 s in the foreground.
- **Clock**: Android is not affected. iOS timers use the wall clock: setting it back by one hour stops the count, so the request waits as on main; back by 20 s makes it end at 50 s. Rare. Before iOS suspends the app its timers go on, so there the time away can count as more than one second.
- **Several lost at once**: 1 to 4 of 5 recover in 8.1 to 8.3 s. All 5: error at 30 s, retry 0.2 s. With 5 dead idle connections a person needs two retries (error at 30 s twice, then 8.2 s). Main never recovers by itself.
- **Texts and retry**, dead link: areas, context, sections, See all, load more, search, event, pull on Discover and on a list, and See all while offline. Each ends at 30.0 to 30.8 s with the usual text, the spinner stops, loaded cards stay, and one press on retry loads the content. The offline notice stays.
- **Saved refresh**, 3 saved events: same times and request counts as main for a dead server (15.0 s, 1 request), an older API (0.48 s, 4 requests) and an older API that stops answering (15.2 s, 3 requests).

## Server load

50 clients launch within one second. The API is a model with 5 database connections; a closed request still runs.

| API                                   | Requests main → after | Failed for people | Last client done  | API idle again    |
| ------------------------------------- | --------------------- | ----------------- | ----------------- | ----------------- |
| Every answer takes 9 s                | 350 → 685 (1.96x)     | 0 → 0             | 28.0 → 28.0 s     | 28.0 → 28.0 s     |
| Frozen for 9 s, then 40 ms per query  | 350 → 416             | 0 → 0             | 11.7 → 12.2 s     | 11.7 → 12.2 s     |
| Frozen for 20 s, then 40 ms per query | 350 → 417             | 0 → 0             | 22.7 → 23.3 s     | 22.7 → 23.3 s     |
| Endless queue, 600 ms per query       | 350 → 595             | 0 → 0             | 42.1 → 44.5 s     | 42.1 → **71.6 s** |
| Endless queue, 900 ms per query       | 350 → 511             | 0 → **145**       | 63.1 s → see note | 63.1 → **92.8 s** |

Note: the last client ended at 55.3 s, with errors. The endless queue cannot form in today's API, which refuses a request after 1.5 s without a database connection.

## Checks

- Five faults made on purpose: the new test catches four, and the existing test the fifth (a late second answer). The code was restored and compared.
- `CI=true mise exec -- pnpm run check`, once, with the new test: exit 0. Mobile 59 suites and 451 tests. State covered (Markdown excluded): `2bf01f4e900da1caee13c82b44192ec51baaf2b1`.

## Not verified

A device, Hermes, a real radio, real suspension, HTTP/2, a real database under load, and how the native fetch reports a cancelled body.

## Workspace

Scripts and raw output are in `hunt/test-lost-answers/` outside the repository. The harness was removed from the worktree and nothing was left running.
