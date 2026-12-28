# Idle connections implementation

## Changes (under `apps/backend`)

- `src/db/database.ts`, only in `connect()`:
  - `idleTimeoutMillis: 60_000`, with the reason.
  - When a connection is released while it still waits for an answer, it is ended, so the pool drops it (3 lines of code).
- `test/unit.test.ts`: "an idle database connection is kept for a minute, then closed" and "a connection that stops answering costs one request, a canceled query none". Each failed before its part of the change.
- `test/fake-postgres.ts`: counts accepted connections and can answer with a server cancel.

No statement in `architecture.md` or `build.md` became untrue.

## How the drop works

After `query_timeout`, pg rejects the query but keeps it as the active one, and the pool takes the connection back as healthy. Later queries on it wait behind the first and time out too. The pool emits `release` before it decides whether to keep a connection; ending the client there closes the socket, and the pool removes it. After a cancel by the server (57014) nothing is active, so the connection stays.

## Results

**First request after 15 s**, through the API app and `connect()`, with a proxy that adds the delay to each database trip. Median (min to max) in ms, load 3 to 6. "Before" and "60 s only" n = 12 on `953ff46`, "final" n = 6 on `51a3019`.

| Delay | Route     | Before           | 60 s only       | Final          |
| ----- | --------- | ---------------- | --------------- | -------------- |
| 0     | Areas     | 48 (39 to 68)    | 2.6 (1.0 to 12) | 5.1 (1.1 to 6) |
| 0     | Discovery | 53 (48 to 74)    | 6.4 (2.7 to 11) | 11 (3.4 to 12) |
| 10 ms | Areas     | 92 (84 to 110)   | 16 (14 to 18)   | 13 (12 to 18)  |
| 10 ms | Discovery | 139 (129 to 164) | 57 (53 to 62)   | 64 (46 to 69)  |

New connections for each pause: 1 before, 0 after. After a burst, all 5 connections closed 10 s later before and 60 s later after. Most of the gain at no delay is the emulated local PostgreSQL. The proxy does not delay the TCP handshake and there is no TLS; both would make a new connection dearer. Only pauses of 10 to 60 seconds gain.

**The network silently forgets the open connections**, new ones work. Failed requests (503 after 2.5 s):

| Requests                                    | Unchanged | 60 s only | 60 s with the drop |
| ------------------------------------------- | --------- | --------- | ------------------ |
| One every 5 s                               | 8 of 8    | 8 of 8    | 1 of 8             |
| One every 15 s                              | 0 of 8    | 8 of 8    | 1 of 8             |
| 5 at once every 5 s, all 5 connections lost | 20 of 20  | 20 of 20  | 5 of 20            |

No version logged `DATABASE_CONNECTION_LOST` here: the dropped connection ends without an error event, and the API logs the failed request as before.

**A living connection whose answer comes too late** (real PostgreSQL, 0.4 s query timeout, 3 s query):

| Case                                 | Unchanged and 60 s only                            | With the drop                       |
| ------------------------------------ | -------------------------------------------------- | ----------------------------------- |
| Worker job (`runJob`)                | Fails after 1.6 s; its lock stays held in the pool | Fails after 1.6 s; the lock is free |
| Next run of that job                 | Skipped                                            | Succeeds                            |
| Transaction                          | Fails after 0.8 s, nothing saved                   | The same                            |
| Next query on that pool              | Fails                                              | Succeeds on a new connection        |
| Query canceled by the server (57014) | Connection kept                                    | Connection kept                     |

So the drop also mends an existing fault: the timed-out unlock never reached the server. No live source uses this yet. As before, such a run is marked interrupted by the next one.

**Process endings:** `db:migrate` and `db:seed:demo` exit within 10 ms of their last output; the worker and the API within 0.02 s of SIGTERM or SIGINT, exit 0.

## The trade-off

- Up to 5 connections for each API process stay open 50 s longer after their last use.
- After a silent loss, each lost connection costs one failed request if it is used again within 60 s. That is much better than now for requests less than 10 s apart, and slightly worse for those 10 to 60 s apart, which now get a new connection and do not fail.
- When the database is only very slow, a timed-out connection is now replaced instead of reused, which costs it a new connection.
- The drop reads `_activeQuery`, an internal field of pg. If an update renames it, the drop stops working without an error at run time; the new test catches that.

## Checks

- `mise exec -- pnpm run check`: exit 0 (scripts 49, website 10, contracts 12, backend 18 and mobile 619 tests).
- `mise exec -- pnpm test:integration` under the shared lock: passed.
- State without Markdown: `a1e66805e53820b45360501cbb1bb4f3cc492e4e`

Not verified: a real network that forgets connections (a proxy imitated it), a production database, and TLS. If the network is dead in the middle of a job, the server holds the job's lock until it notices, as before.

The measuring scripts are temporary: `bench/idle-pause.mjs`, `bench/idle-loss.mjs` and `bench/idle-ends.mjs` in the coordinator's scratch folder. `idle-loss.mjs` compared temporary copies of `database.ts`, which were deleted.
