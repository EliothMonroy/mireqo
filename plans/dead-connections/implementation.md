# Dead connections implementation

## Changes (under `apps/backend`)

- `src/db/database.ts`, only in `connect()`: a connection that is released while it still waits for an answer is ended, so the pool drops it (3 lines of code and a comment).
- `test/unit.test.ts`: "a connection that stops answering costs one request, a canceled query none". It failed before the change.
- `test/fake-postgres.ts`: counts accepted connections and can answer with a server cancel.

No statement in `architecture.md` or `build.md` became untrue.

## How it works

After `query_timeout`, pg rejects the query but keeps it as the active one, and the pool takes the connection back as healthy. Later queries on it wait behind the first and time out too. The pool emits `release` before it decides whether to keep a connection; ending the client there closes the socket, and the pool removes it. After a cancel by the server (57014) nothing is active, so the connection stays.

The dropped connection ends without an error event, so nothing extra is logged. The API logs the failed request as before.

The fix also mends the worker's lock: when a job timed out, its unlock never reached the server, the lock stayed held in the pool, and the next run was skipped. No live source uses this yet.

Measurements and checks are in [testing.md](testing.md).
