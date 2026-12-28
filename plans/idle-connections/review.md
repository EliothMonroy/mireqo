# Idle connections review

**Verdict: Successful.** Rating: **has a trade-off: after a silent loss, requests 10 to 60 s apart can now fail, once for each lost connection; before, they did not.** The owner decides about merging.

## The drop is correct

Read in the installed pg 8.23.0, pg-pool 3.14.0 and kysely 0.29.5:

- pg-pool emits `release` synchronously, before it decides whether to keep the connection. `client.end()` sets `_ending` at once and closes the socket, so the same call removes the connection. It never reaches the idle list, cannot be handed out again, and frees its place. pg does not document this order; the new test fails if it changes.
- pg clears `_activeQuery` before it reports a result or a server error, so ordinary answers, SQL errors, server cancels and finished rollbacks keep their connection. Ending a healthy one takes a stopped process or a value that cannot be serialized, and costs one new connection.
- Cursors and pipelining are not used here.
- `end()` never rejects, and a connection ended on purpose reports no error, so there is no log line and no unhandled error.
- No public way is simpler. kysely releases without an error, `getTransactionStatus()` does not show a waiting query, and `pipeline` changes how every query is sent.

pg is pinned to an exact version, so a renamed field can only arrive with an update, and the test then fails.

## Opinion: the drop alone would be the easier merge

The two parts are separable. The drop mends a fault and has almost no cost. It also stops one timed-out transaction from breaking later requests, and frees the worker's lock. The 60 seconds only save about 50 to 90 ms on the first request after a pause of 10 to 60 seconds, and they alone bring the trade-off. If the owner does not want it, remove `idleTimeoutMillis` with its comment and the test "an idle database connection is kept for a minute, then closed"; the rest stays valid (measured as "Drop only" in [testing.md](testing.md)).

## Not blocking

- An older fault remains in the worker: when an answer comes after the rollback has given up but before the job ends, the connection goes back to the pool in an open transaction. No live source uses the worker yet. Also ending connections whose public `getTransactionStatus()` is not `I` would probably mend it; that is not tried.
- `architecture.md` and `build.md` stay true.

## Delivery

One commit and a pull request against `main`; both are named in the final report. `changelog.md` is left out so that parallel pull requests do not conflict; the proposed line is in the pull request. The worktree is kept for the coordinator.
