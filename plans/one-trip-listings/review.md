# One trip listings review

**Verdict: Successful.** Both event listings send one statement instead of 4 to 6 and give the same answers. Reviewed: the difference with `main` at `953ff46`, state `8c25a7bfaab125ec7550bf967bbea514d3f29c5d`, with [testing.md](testing.md).

**Rating: has a trade-off**, a small one:

1. The first request on a new connection to a database without network delay takes about 2 ms longer, of about 50.
2. The count and the page share one 2-second limit. A time-of-day search took 126 ms at 100,000 events, so this needs a far larger catalog or a slow database.
3. `eventPage` does more at once and has 30 more lines in total to maintain.
4. A bad request to a broken or incomplete database can get another error status.

## Assessment

- **Correct:** one statement sees one snapshot, so the transaction is not needed. Checks run in the old order.
- **Who notices:** nobody today. The API is a local demo beside its database, where a request saves about 1 ms. The gain comes when the database is on another machine: about 3 to 5 trips per page. 10 ms per trip is an assumption.
- **Scope:** only the two listings, their tests and one sentence in `architecture.md`, which is true. No contract or dependency change.
- **Numbers:** honest. My measurements agree, and the implementer reported that search on 100,000 events does not get faster.

## Readability

A person who knows the old code can follow it: the filters are built as before, and comments explain the left join and the time zone subquery. Three places need a second look. None needs a change:

- `page.flatMap((row) => row.summary ?? [])` drops the empty row of an area without events. It is safe, because the table refuses a summary that is not an object.
- `readCursor` takes `identity` from `...raw` only to avoid two variables with one name.
- `readContext` now also refuses an unknown area, which its name does not say; its comment does.

## Delivery

Commit, push and PR by the reviewer. `changelog.md` is left to the coordinator, as instructed. The worktree stays.
