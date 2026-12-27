# Saved refresh review

**Verdict: Successful.** A refresh no longer waits one network round trip for each saved event, and the guarantees of the present refresh stay, except for the time limit described below.

Reviewed: the uncommitted tree on `06456ea`, state `86f21d31f0e9d2c6e851a3b8b560eaa2f3bc4316`, which I computed again and which is the state the tester passed.

## Assessment

- **Endpoint:** `GET /v1/event-details?id=...&id=...` is additive and outside `/v1/events/`, where any name is a valid event ID. The query and the response use the shared schemas, so OpenAPI has the limits. One SELECT and one mapping serve the single and the batch endpoint, so they cannot drift apart. An event with invalid stored data is in neither list; the schema description says so. Existing endpoints and older apps are unchanged.
- **Store:** `enrichAll` checks each event by its revision and freshness, then publishes once and writes once. `enrich` is the same operation for one event. The disk order with later taps, the return to the stored state and the retry are kept. A successful write now publishes only when the error text changes; no caller needs the extra publication.
- **Fallback and timeout:** one loop with one variable, the batch size (50, 10 or 1). Each rule answers a demonstrated case: an older API, a slow link, a dead server. I found no shorter form that keeps all three.
- **404 codes:** only the API's own `NOT_FOUND` starts the fallback. A missing event, a proxy page or an outage does not.
- **Scope:** only what the plan names. No dependency, migration or screen change.

## What changes for the worse

- `main` waits without a limit; this branch needs ten events within 15 s. It fails where `main` slowly succeeds: about 17 KB for each event at 100 kbps, 8.6 KB at 50 kbps, 3.4 KB at 20 kbps. The events after such a group fail too. Today's events, about 1 KB, pass at 20 kbps.
- A lost batch costs up to 50 events until the retry, not one.

Both end with the existing message and the old snapshots.

## Evidence

The before and after numbers come from two independent runs of the real client, store, `app.ts` and `catalog.ts` over sockets. PostgreSQL time was measured apart and is small. The claims are honest: about 3x for 5 saved events, 10x from about 20, later on a link of 400 kbps. No device was used.

## Findings

None prevents success.

1. `implementation.md` gave about 16,000 characters as the limit at 100 kbps; the tester saw 15,000 fail. Corrected.
2. The 8,217 bytes in `implementation.md` and `testing.md` are the request path. The whole request line is 8,230 bytes. Corrected in `implementation.md`; the conclusion about proxies limited to 8 KB is the same.
3. `architecture.md` said that the refresh works "serially", one saved ID after another. It now describes batches. The owner decides on architecture changes, so the PR says this openly.

## Not verified

Hermes, a phone or emulator, native SQLite, TLS, real mobile networks, and a proxy in front of the API.

## Delivery

Committed on the feature branch and rebased on `main` at `4ceaf4b` by the reviewer. The full check and the database integration test run on that commit; their results and the merge with the startup-restore PR are in the PR text. The coordinator pushes, opens the PR and cleans up.
