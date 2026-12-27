# Saved refresh in batches

The approved plan, as the coordinator gave it to the implementer.

Goal: refreshing saved events must not wait one network round trip per event. Today 20 saved events take 8.6 s at a 400 ms round trip and 100 take 43 s on a slow link; client-only concurrency stops at 5x.

## Do

1. **Contract and API.** One additive GET endpoint returns details for up to 50 event IDs in one response, on a path that cannot be an event ID. 50 IDs of 160 characters must work. The response has the found items in the shape of the existing details response, and the IDs that were not found. Shared TypeBox schemas validate both sides; invalid or too many IDs give 400; one SQL statement gives one snapshot. Existing endpoints and older apps stay unchanged. Update OpenAPI, unit tests and an integration test.
2. **Mobile.** `refreshSavedEvents` asks in batches and applies each through one store operation: one publication, one SQLite transaction. Keep the guarantees:
   - the membership revision of each ID is captured at request start; an event removed or changed during the refresh is not restored or overwritten;
   - IDs no longer saved are skipped, and an older `refreshedAt` never wins;
   - failures and not-found are counted the same way with the same messages, and old snapshots stay;
   - one invalid item does not fail its batch;
   - writes stay ordered with later taps, and a failed write reconciles and offers a retry;
   - one refresh at a time, and the reminders' time limit still works.
3. **An older API.** Fall back to one-by-one only if the endpoint is missing. The API's `NOT_FOUND` (route) is not `EVENT_NOT_FOUND`, and `request()` maps every 404 to `NOT_FOUND`.
4. **Lost connection.** Each batch of the visible refresh gets a 15 s limit, like the reminders, and ends with the existing failure message. No limit for other requests.

Update "serially" in `architecture.md`.

Out of scope: SavedScreen rendering and the clock, hydration, gzip.

## Measure

Requests, publications, transactions and time for 5, 20, 100 and 1,000 saved events at 20, 100 and 400 ms, and at 400 ms with 400 kbps, before and after, over real sockets. Bad conditions: a connection dropped in the 2nd of 4 batches, a server that hangs, unsave and save again during the refresh, an API without the endpoint.
