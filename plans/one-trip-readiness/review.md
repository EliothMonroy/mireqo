# One-trip readiness review

Verdict: **Successful.** Rating: **no downside.** Reviewed state: see [testing.md](testing.md).

- **Correct:** one statement, and every missing table, column, privilege or PostGIS is refused with the same code as before.
- **Small and in scope:** only `ready()` and its tests changed. `connect()`, the pool and the API are untouched, and column names are still checked by the compiler. `architecture.md` and `build.md` stay true.
- **Numbers:** repeated independently; they agree.
- **Who notices:** whatever calls `/v1/ready`, and the start of the worker. The app does not call it, so its users notice nothing.

## The time limit

The 2-second limit now covers the whole check. Results differ only when every part stays under 2 seconds but together they need more. The check normally needs about 1 ms, so that database is over a thousand times slower than normal, and catalog requests have the same limit. "Not ready" is a fair answer there, and it comes sooner. This is not counted as a downside, but the PR names it.

## Finding

One test gap (`details`), closed by the tester. No open findings.

## Delivery

Commit and PR on `t3/readiness-check-in-one-trip`. `changelog.md` is left alone on purpose: one entry for all parallel changes follows. The coordinator merges and removes the worktree.
