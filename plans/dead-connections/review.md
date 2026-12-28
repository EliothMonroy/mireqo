# Dead connections review

**Verdict: Successful.** Rating: **has a trade-off, a small one: when the database pauses for about 3 seconds or longer and then goes on without losing anything, up to about five more requests fail than today.** The owner decides about merging. I recommend it: a lost connection that keeps failing every request is worse than a few more errors in a pause during which many requests fail anyway.

## The fix is correct

Read in the installed pg 8.23.0, pg-pool 3.14.0 and kysely 0.29.5:

- pg-pool emits `release` synchronously, before it decides whether to keep the connection. `client.end()` sets `_ending` at once and closes the socket, so the same call removes the connection. It never reaches the idle list, cannot be handed out again, and frees its place. pg does not document this order; the new test fails if it changes.
- pg clears `_activeQuery` before it reports a result or a server error, so ordinary answers, SQL errors, server cancels and finished rollbacks keep their connection.
- Cursors and pipelining are not used here.
- `end()` never rejects, and a connection ended on purpose reports no error, so there is no log line and no unhandled error.
- No public way is simpler. kysely releases without an error, `getTransactionStatus()` does not show a waiting query, and `pipeline` changes how every query is sent.

## Who is worse off than today

- App users whose request falls into a pause of the database that ends by itself (numbers in [testing.md](testing.md)). The app shows its usual error with a retry. Requests after the pause are fine.
- Nobody after a silent loss: no measured case fails more often than before.
- The next person who updates pg. `_activeQuery` is internal: if it is renamed, the fix stops working without an error at run time. pg is pinned to an exact version and the new test fails, so this cannot arrive unnoticed while the checks run.

## Not blocking

- An older fault remains in the worker: when an answer comes after the rollback has given up but before the job ends, the connection goes back to the pool in an open transaction. No live source uses the worker yet. Also ending connections whose public `getTransactionStatus()` is not `I` would probably mend it; that is not tried.
- `architecture.md` and `build.md` stay true.

## Delivery

A second commit on the branch of pull request #58, whose title and text now describe only this fix. `changelog.md` is left out so that parallel pull requests do not conflict; the proposed line is in the pull request. The worktree is kept for the coordinator.
