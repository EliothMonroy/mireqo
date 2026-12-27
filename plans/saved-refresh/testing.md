# Testing

Independent test of the uncommitted working tree on `t3/10wh-fix-batch-refresh-of-saved-events`, base `06456ea`.

## Result: passed

Tested state (Markdown excluded): `86f21d31f0e9d2c6e851a3b8b560eaa2f3bc4316`. My first test found one defect, D1: on a slow link, a batch that needed more than 15 s failed as a whole and every retry failed too. It is fixed: such a batch is asked for again in batches of 10, and a request for 10 or fewer events that reaches the limit ends the refresh.

## Retest of the fix

Real code over sockets, load 10 to 18. All runs of a case agreed within 0.5 s.

| Case                                                         | Runs | `main`           | This branch          |
| ------------------------------------------------------------ | ---- | ---------------- | -------------------- |
| 50 events, 12,000 characters, 400 kbps                       | 3    | 35.2 s, 0 failed | 31.8 s, 0 failed     |
| 50 events, 20,000 characters, 400 kbps                       | 1    | 44.1 s, 0 failed | 40.8 s, 0 failed     |
| 50 events, 2,500 characters, 100 kbps                        | 3    | 46.1 s, 0 failed | 33.3 s, 0 failed     |
| 150 events, only the 2nd 50 with 14,000 characters, 400 kbps | 3    | 80.2 s, 0 failed | 39.1 s, 0 failed     |
| 200 events, 2nd request never answered                       | 3    | No limit         | 16.9 s, 0 failed     |
| 1,000 events, 1st request never answered, 400 ms             | 1    | No limit         | 55.8 s, 0 failed     |
| 1,000 events, nothing is ever answered                       | 3    | No limit         | 30.0 s, 1,000 failed |

The slow cases download up to twice the bytes, because the first attempt is lost.

- **Taps and counts**: 400 random refreshes of 1 to 180 events, with lost and unanswered requests and with events unsaved or saved again during any attempt. Nothing was restored or lost, every other event was refreshed or counted once, none took more than two limits, and no timer stayed. A late first answer is dropped, and the message has the right number (the implementer's tests, which I read and ran).
- **Reminders**: on a dead server the silent refresh shows nothing and keeps the scheduled reminders. A visible refresh waits up to 30 s for it (15 s for 10 or fewer events), then works.
- **Faults**: four in the new rule, each caught.

## Where `main` still succeeds and this branch fails

Ten events must arrive within 15 s, or all remaining events fail, also on a retry. Measured with 10 saved events at 600 ms, one run each; `main` had no failure in any of them:

| Link     | Passes           | Fails             | Limit for each event, by calculation |
| -------- | ---------------- | ----------------- | ------------------------------------ |
| 100 kbps | -                | 15,000 characters | about 17 KB                          |
| 50 kbps  | -                | 7,000 characters  | about 8.6 KB                         |
| 20 kbps  | 2,000 characters | 3,000 characters  | about 3.4 KB                         |

- Today's events (about 1 KB) pass at 20 kbps. At 400 kbps even the maximum of 20,000 characters passes.
- One group of ten very large events also costs the events after it: 150 events of which ten have 20,000 characters, at 100 kbps, gave 100 failed after 35.7 s. `main` needed 125 s and had no failure.
- By reading, not measured: with 10 or fewer saved events, a pause of more than 15 s (a server that is starting, a tunnel) ends as a failure, where `main` would wait. With more, that takes about 30 s. A retry then works.

These need a very slow link with long descriptions, or a long pause, and end with the existing message and the old snapshots. I do not count them as a defect.

## Confirmed numbers

Measured before the fix of D1, which does not change a refresh without a timeout.

Implementer's harness, my own run, load 30 to 64. Median (worst); before and after both ended with every event detailed and no failure.

| Saved | Link                | n   | `main`             | This branch      | Ratio |
| ----- | ------------------- | --- | ------------------ | ---------------- | ----- |
| 5     | 100 ms              | 7   | 659 (779) ms       | 205 (210) ms     | 3.2x  |
| 10    | 100 ms              | 7   | 1,220 (1,298) ms   | 207 (244) ms     | 5.9x  |
| 15    | 100 ms              | 7   | 1,747 (1,850) ms   | 211 (300) ms     | 8.3x  |
| 20    | 100 ms              | 7   | 2,267 (2,363) ms   | 209 (234) ms     | 10.8x |
| 100   | 100 ms              | 5   | 11,176 (11,811) ms | 349 (581) ms     | 32x   |
| 1,000 | 100 ms              | 3   | 117.5 (126.6) s    | 3.71 (4.05) s    | 32x   |
| 5     | 400 ms              | 7   | 2,472 (2,535) ms   | 812 (859) ms     | 3.0x  |
| 20    | 400 ms              | 7   | 8,666 (8,907) ms   | 809 (831) ms     | 10.7x |
| 20    | 400 ms, with screen | 5   | 9,004 (9,834) ms   | 905 (1,065) ms   | 9.9x  |
| 20    | 400 ms, 400 kbps    | 5   | 9,047 (9,386) ms   | 1,242 (1,433) ms | 7.3x  |
| 30    | 400 ms, 400 kbps    | 5   | 13.7 (14.2) s      | 1.44 (1.57) s    | 9.6x  |
| 100   | 400 ms, 400 kbps    | 5   | 45.8 (46.4) s      | 3.38 (3.81) s    | 13.6x |

- 10x starts at about 20 saved events, and at slightly more than 30 on 400 kbps. A handful of events gains 3x.
- Requests, publications and transactions are as stated: 20 events 20/40/20 → 1/1/1, 1,000 events 1,000/2,000/1,000 → 20/20/20.
- Weaker than stated: 1,000 events at 100 ms gave 32x, not 46x, at load 64.
- The harness runs the real client, store, SQL text, `app.ts` and `catalog.ts`. A driver in memory answers the SELECT. Its proxy kept an aborted response on the link; I corrected that in my copy before measuring slow links.

## What I tried to break

- **Store**: 3,000 random sequences (45,000 steps, 5,726 periods of failing writes) of taps, late answers, failures and retries gave the same entries, disk, error and revisions as `main`'s store. An earlier failed removal is forgotten when details arrive, on `main` too.
- **Endpoint over a socket**: 1 and 50 IDs, and 50 of 160 characters with 8 KB of other headers, give 200. 51, none, empty, duplicates (also when only one is encoded), 13 invalid or badly encoded IDs, `id[]=` and an extra parameter give 400. `/v1/events/event-details` is still an event ID. OpenAPI has the route with its limits.
- **Header limit**: 50 IDs of 160 characters, all colons and percent-encoded, exceed Node's 16 KB and give 431. The app does not encode colons. The longest request line is 8,217 bytes; a proxy limited to 8 KB, a common default, would refuse it. Demo IDs need about 1.4 KB.
- **Fallback**: HTML and foreign JSON with 404, 500, 503 and broken JSON cost 4 requests for 200 events. An endpoint that disappears during a refresh keeps the finished batches.
- **During a refresh**: unsave, and unsave and save again, before and after the answer, also after a restart.
- **Queue**: a second refresh waits for a silent one that is never answered, see above.

Tests added: `saved-refresh-edges.test.ts` (9), an event of an area that is not offered in the integration test, and two refused requests in the backend unit test.

Nine faults, made in a scratch copy, were all caught. One, details not remembered after saving again, passed the implementer's tests and is caught by the new one.

## Checks

- Full check: the implementer's run on this same state, exit 0, mobile 57 suites and 410 tests. I added no test in the retest. My own full check before the fix also passed (state `211b3bcb0119a68d7631820a04b1fd49d58c5d1b`).
- Integration test on real PostgreSQL/PostGIS (54330), with the development database replaced by an empty one: passed before the fix, which changes no backend code.
- PostgreSQL time with 1,000 events (n = 100, load 15): one event 1.1 ms (worst 3.8), a batch of 50 2.2 ms (worst 5.5).

## Not verified

Hermes, a device, native SQLite, TLS, real mobile networks, and a proxy in front of the API.
