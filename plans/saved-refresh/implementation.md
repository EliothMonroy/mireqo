# Implementation

## Changes

- **Contracts** (`event-details.ts`, `index.ts`): batch query and response schemas, a parser that keeps the valid items, and `parseApiError`.
- **API** (`app.ts`, `catalog.ts`): `GET /v1/event-details?id=...&id=...`, 1 to 50 different IDs. The single and the batch endpoint share one SELECT and one mapping. An event whose stored data is invalid is in neither list, so the app counts it as failed.
- **Mobile** (`data/`): `saved-refresh.ts` asks in batches, one after another; `event-details.ts` has the request; `saved-store.ts` has `enrichAll`, which `enrich` now uses; `SavedStorage.write` takes a list of changes and `saved-sqlite.ts` stores it in one transaction; `catalog.ts` keeps the API's own code of a 404 as `apiCode`; `reminders.ts` no longer passes its limit, because every refresh request has the same 15 s.
- **Publications**: a successful write publishes only when the error message changes. This also applies to a single save.
- **Existing tests**: only their fakes changed. `disk()` in `saved-store.test.ts` takes the new list, and three suites answer a batch through the same `getEventDetails` mock (`test/event-details-fixtures.ts`). No assertion was changed.

## Measurements

Node 24, V8, jest-expo, load average 12 to 56. Real `refreshSavedEvents`, store and storage code of `06456ea` and of this branch, interleaved, over real sockets through a proxy that adds the delay. SQLite is a real file through `node:sqlite`. The API is the real `app.ts` and `catalog.ts`, but a driver in memory answers the SELECT, so **PostgreSQL time is not included**. Measured apart with 1,000 events (n = 100): one event 2.8 ms (worst 50), a batch of 50 5.1 ms (worst 133). Each run opens a new connection. Median (worst).

| Saved | Link             | n   | Before           | After            | Ratio |
| ----- | ---------------- | --- | ---------------- | ---------------- | ----- |
| 5     | 20 ms            | 7   | 152 (179) ms     | 46 (48) ms       | 3.3x  |
| 5     | 100 ms           | 7   | 628 (652) ms     | 204 (209) ms     | 3.1x  |
| 5     | 400 ms           | 7   | 2,430 (2,928) ms | 806 (826) ms     | 3.0x  |
| 5     | 400 ms, 400 kbps | 7   | 2,547 (2,557) ms | 907 (909) ms     | 2.8x  |
| 20    | 20 ms            | 7   | 543 (573) ms     | 49 (50) ms       | 11x   |
| 20    | 100 ms           | 7   | 2,297 (2,610) ms | 210 (222) ms     | 10.9x |
| 20    | 400 ms           | 7   | 8,621 (8,697) ms | 820 (842) ms     | 10.5x |
| 20    | 400 ms, 400 kbps | 7   | 9,011 (9,055) ms | 1,226 (1,233) ms | 7.3x  |
| 100   | 20 ms            | 7   | 2,470 (3,977) ms | 78 (119) ms      | 32x   |
| 100   | 100 ms           | 5   | 10,874 (10,903)  | 322 (384) ms     | 34x   |
| 100   | 400 ms           | 5   | 41.4 (42.0) s    | 1.23 (1.26) s    | 34x   |
| 100   | 400 ms, 400 kbps | 5   | 43.3 (43.3) s    | 3.24 (3.25) s    | 13x   |
| 1,000 | 20 ms            | 5   | 27.6 (30.5) s    | 0.82 (1.11) s    | 34x   |
| 1,000 | 100 ms           | 5   | 106.4 (108.5) s  | 2.31 (2.40) s    | 46x   |
| 1,000 | 400 ms           | 3   | 406.6 (411.1) s  | 8.69 (8.69) s    | 47x   |
| 1,000 | 400 ms, 400 kbps | 3   | 429.4 (434.3) s  | 28.9 (29.0) s    | 15x   |

With the real `SavedScreen` on top, repeated at load 18 to 28 (n = 7, 5, 5):

| Saved | Link   | Before             | After          | Ratio |
| ----- | ------ | ------------------ | -------------- | ----- |
| 20    | 100 ms | 2,222 (2,329) ms   | 274 (303) ms   | 8.1x  |
| 20    | 400 ms | 8,532 (8,686) ms   | 857 (869) ms   | 10.0x |
| 100   | 100 ms | 16,118 (16,870) ms | 520 (1,360) ms | 31x   |

The first screen run, at load 32 to 51, gave 9.0x, 9.8x and 24x. A repeat of four rows without the screen at load 38 to 43 gave the same medians within 14% (3.0x, 11.1x, 34.6x, 10.5x), with single outliers up to 3.2 s on the new side. That repeat stopped at its screen cases with `ECONNRESET`, which I attribute to the harness's reused control connection; without the reuse they passed. The machine was never quiet.

Counts do not depend on load:

| Saved | Requests   | Store publications | SQLite transactions |
| ----- | ---------- | ------------------ | ------------------- |
| 5     | 5 → 1      | 10 → 1             | 5 → 1               |
| 20    | 20 → 1     | 40 → 1             | 20 → 1              |
| 100   | 100 → 2    | 200 → 2            | 100 → 2             |
| 1,000 | 1,000 → 20 | 2,000 → 20         | 1,000 → 20          |

A handful of saved events gains 3x. 10x starts at about 20 events, and later on a link of 400 kbps, where the bytes take the time. The prototype sent 4 batches at once and was faster only at 1,000 events (2.5 s against 8.7 s at 400 ms); batches one after another keep the present order and share a slow link with nothing.

## Bad conditions (one run each)

| Condition (100 ms unless noted)              | Before                       | After                                                                |
| -------------------------------------------- | ---------------------------- | -------------------------------------------------------------------- |
| Connection dropped in the 2nd request of 200 | 21.6 s, 1 failed             | 0.7 s, 50 failed, the other 3 batches refreshed                      |
| 2nd request never answered, 200 saved        | Not ended when stopped, 40 s | Before the D1 fix: 15.5 s, 50 failed. Now the 50 are asked for again |
| Nothing ever answered, 20 saved              | Not ended when stopped, 40 s | 15.0 s, 20 failed                                                    |
| Unsave, and unsave and save again (400 ms)   | Intent kept                  | Intent kept, also after a restart                                    |
| 20 events that the catalog no longer has     | 2.2 s, 20 missing            | 0.2 s, 20 missing                                                    |
| The real API of `06456ea`, 20 saved          | 2.3 s, 20 requests           | 2.3 s, 21 requests, same result                                      |

Scripts and raw output: `hunt/fix-saved-refresh/` (`setup.sh`, `all.sh`, `raw/`).

## Fix of D1 (testing.md): slow links and dead servers

Only a timeout changes the batch size: a batch of more than 10 events is asked for again in batches of 10, and a second timeout ends the refresh with the rest counted. Against an older API, the first single request that times out ends the refresh too. Measured with the tester's corrected proxy, one run each, load 14 to 24:

| Case                                   | `06456ea`             | With the fix         |
| -------------------------------------- | --------------------- | -------------------- |
| 50 events, 12,000 characters, 400 kbps | 35.3 s, 0 failed      | 31.9 s, 0 failed     |
| 50 events, 20,000 characters, 400 kbps | 44.3 s, 0 failed      | 40.9 s, 0 failed     |
| 50 events, 2,500 characters, 100 kbps  | 46.0 s, 0 failed      | 33.3 s, 0 failed     |
| 100 events, 2,500 characters, 100 kbps | 91.5 s, 0 failed      | 50.9 s, 0 failed     |
| 1,000 events, nothing is ever answered | Never ends (no limit) | 30.0 s, 1,000 failed |

Nothing got slower (n = 5, 400 ms): 20 events 8,518 (8,549) → 810 (815) ms; 100 events 40.8 (41.1) → 1.22 (1.31) s. The first attempt's bytes are lost, so these slow cases download up to twice as much as before.

## Limits

- A lost batch now costs up to 50 events instead of one, until the retry.
- An event saved again while its batch is on the way keeps its summary until the next refresh. That was already so for a single request, but a batch is a larger window.
- One lost answer now costs up to 15 s and smaller batches for the rest. With 10 or fewer events, or in a second small batch, it ends the refresh, because the same request would only be repeated.
- A link that cannot deliver 10 events in 15 s still fails: by calculation, events of about 17 KB each at 100 kbps, 8.6 KB at 50 kbps and 3.4 KB at 20 kbps. At 100 kbps the tester saw descriptions of 15,000 characters fail (about 18 KB for each event, because accented letters take two bytes). `main` succeeds there, slowly. The events after such a group fail too.
- A second refresh waits for a silent one of a dead server for up to 30 s.
- **Deployment note:** the longest request path is 8,217 bytes, for 50 IDs of the maximum length (160); with the method and version the request line is 8,230. A proxy limited to 8 KB, a common default, would refuse it; Node accepts 16 KB. Demo IDs need about 1.4 KB.
- Not measured: Hermes, a device, native SQLite and TLS.

## Checks

- `CI=true mise exec -- pnpm run check`: exit 0 after the D1 fix. Mobile 57 suites and 410 tests. State covered (Markdown excluded): `86f21d31f0e9d2c6e851a3b8b560eaa2f3bc4316`.
- Integration test on the test database (54330): passed before the D1 fix, which changes no backend code. The test also reads the development database on 54329, which was stopped and off limits, so a preload pointed only that URL to an empty stand-in database on the test server (`hunt/fix-saved-refresh/integration.sh`). The plain `pnpm test:integration` was not run.
- Five faults made on purpose (wrong 404 code, no replay after the fallback, no abort, no revision check, always publishing) were each caught by the new or existing tests.
- Not run: any device.

## Shared files

`architecture.md`, `build.md`, `apps/backend/src/app.ts`, `catalog.ts`, `data/saved-store.ts`, `saved-sqlite.ts`, `saved-store.test.ts`, `reminders.ts`, `reminders*.test.ts`, `data/catalog.ts` and `SavedScreen.test.tsx` (its mock only). `SavedStorage.write` has a new signature: another branch's fake that reads `(id, value)` must take a list.
