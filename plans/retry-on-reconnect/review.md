# Retry on reconnect review

**Verdict: Successful.** When the phone is online again, what failed is requested again without a tap. Risk: low. No real reconnect has been observed on a phone yet.

Reviewed: the uncommitted tree on `abcf721`, state `68c86a3a5b9747c43e86d4b648418a2550255c17`, computed again before and after the review. It is the state of the tester's passing full check. I changed only Markdown.

## Assessment

- **The condition is right and small.** `UNAVAILABLE` covers a lost connection, 5xx, 429 and any other status except 400 and 404. Refused and unreadable answers stay out. TanStack Query 5.102.8 marks every failed query as stale, also with `staleTime: Infinity`, so older data does not prevent the repeat. It repeats once for each query and joins a request that is already running. `onlineManager` reports only real changes, so repeated "online" events do nothing.
- **Each part is needed.** Without the `fetchMore` part, every loaded page would load again. Without the focus part, requests would be sent in the background. Returning to the app covers that case: the browsing context, the list of areas and Event Details are renewed then, and new sections follow from the new context.
- **`useDiscoveryRefresh`** is needed: otherwise "Retry refresh" stays over renewed rows. Comparing the time of the last renewal is simpler than clearing the message in every place that renews. The cache subscription is the safe way to read the cache while rendering, so I do not ask to remove it.
- **With #40:** a request still waiting when the phone reconnects has not failed, so it is not sent again. #40's second attempt at 8 s normally loads it. If that attempt fell in the offline time, Retry shows at 30 s at the latest. A repeat sent by this change is itself sent at most twice.
- **Not 10x.** Loading takes as long as after pressing every Retry at once. The gain is the tap that is no longer needed.
- The specs and `architecture.md` match. No new dependency, API or native change.

## Checks by the reviewer

- `reconnect.test.tsx`: 25 pass. With the two product files as on `abcf721`, 14 fail and 11 pass, as claimed.
- Every number in the table matches the raw results (`bench.jsonl`; `bench-busy2.jsonl` for 400 kbps).
- Two extra cases in a temporary test file, since removed; see findings 1 and 3.

## Findings

None prevents success.

1. **Accepted: one extra request in Event Details.** When details had loaded before and their refresh failed, pressing Retry while the repeat is running cancels it and sends another: 2 requests instead of 1. Retry there always worked this way. The PR text said "no extra requests"; corrected.
2. **Accepted: sections requested twice** when a refresh and sections failed: 7 requests instead of 4 for 3 sections. Waiting for the refresh would delay the content by one round trip.
3. **Accepted: "Retry refresh" can end without a renewal** when the area is changed and changed back while offline. The offline notice stays, and the list renews after the reconnect. In Search the usual error with "Try again" takes its place. The PR text did not say this; added.

## Not verified

A real reconnect on Android or iOS, and a screen reader. The Android session is run separately.

## Delivery

Committed on the feature branch and merged with `main` by the reviewer. The result of the full check on the merged state is in the PR text. The coordinator pushes, opens the PR and cleans up.
