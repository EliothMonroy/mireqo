# Search index review

**Verdict: Successful.** Text search and date filters no longer prepare or read the whole catalog on each request, apart from the cases named below, and the answers are the same as on `main`.

Reviewed: the uncommitted tree on `06456ea`, state `24d08eb1892a5fe974fd2aaea7918b548e0045cb`, which I computed again and which is the state the tester passed. I changed only Markdown.

## Is it worth having now?

Nobody will notice it with today's 198 events: 6 to 8 ms less on the server for a text search, nothing for the rest. It prepares for real events, which are on hold. Text search is 10 times faster by 2,000 events, date filters only near 100,000. The PR says this first, so the owner can decide to wait. The cost of waiting is low, because the migration is quick while the catalog is small.

## Assessment

- **Migration 005:** the SQL is written out in the file and imports only Kysely, so later code cannot change it. It adds one generated column and changes no stored data. A failure leaves the database at 004. There is no way back in the program, as with the earlier migrations, but the old API works on the new schema.
- **Lock and time limit:** the table is locked while it is rewritten. The limit of 10 minutes applies only to `db:migrate`; the API, worker and seeds keep 2 seconds.
- **Text rule:** I passed every Unicode code point (1,112,063) through the real migration on a filled table, half in titles and half in descriptions. The stored words are the same as with `main`'s SQL for all of them. They differ from `normalizeSearchText` for 9,001, none of which is assigned in PostgreSQL's Unicode 15.1 (Node has 17.0). That difference exists on `main`. It is the kind of difference the tester suspected behind the one unexplained answer (`O:*O`); I did not trace that answer.
- **Date rule:** `0:<date>` to `0:<date>:2` covers exactly the keys of a day. Only today's exact times need the instant, because the context's date and instant come from the same clock and zone.
- **Stored text or GIN:** stored text is the right choice now. It has no index, query syntax or word limit, and it meets the plan's two conditions. GIN is much faster for rare words, but equal for common ones, larger and slower to write. It can be added later.
- **Scope:** only what the plan names. No dependency, endpoint or mobile change.

## Findings

None prevents success.

1. **`order_key` must now be right.** On `main` a wrong key only changed the order; now it hides an event or lists it on a wrong day. The rule was stated under Catalog queries, but not in the section that an author of an import reads. I added it there. The database does not enforce it.
2. **Upgrade note.** `build.md` did not say that the catalog answers 503 during the migration, or that the migration waits for readers and holds up new ones. Added.
3. **Free and Music** still read every row of the catalog until it is much larger, and are about 1 ms slower at 10,000 events. A text search still compares the stored words of every upcoming event in the area.
4. **The two sets of numbers differ.** The implementer measured on a busier Mac. Where they differ, the PR uses the tester's and says so: for example an insert costs 0.14 instead of 0.42 ms per event, and the migration takes 21 instead of 46 s at 100,000 events.
5. An exact time in the years 300 to 999 gets a wrong key from `orderKey()`. Not realistic; an import should reject such dates.

## Not verified

Native PostgreSQL without Rosetta, a quiet Mac, real event text, a real PostgreSQL major upgrade, and the unmodified `pnpm test:integration`, which also reads the development database.

## Delivery

Committed on the feature branch and rebased on `main` at `4ceaf4b` by the reviewer. The full check and the database integration test run on that commit; their results and the trial merge with #36 and #37 are in the PR text. The coordinator pushes, opens the PR and cleans up.
