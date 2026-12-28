# Dead connections decisions

- **Only this fix here:** the planner split the work after the first review, because only the longer idle time made requests fail that work today after a silent loss.
- **Drop the connection when it is released, not when its query times out.** Whoever holds it, such as a transaction or the worker, goes on exactly as before until it gives the connection back.
- **Ask whether an answer is still awaited, not which error came.** pg marks its timeout only with a message text. A connection whose late answer has arrived, or whose query the server canceled, is no longer waiting and stays.
- **pg's `pipeline` option was not used.** It destroys a connection after a query timeout by itself, but it also changes how every query is sent.
- **`_activeQuery` is an internal field of pg,** because pg has no public way to ask this (its `activeQuery` is deprecated). If an update renames it, the pool behaves as it did without the fix and the new test fails.
- **Open, for the owner:** merging, with the trade-off in [review.md](review.md).
