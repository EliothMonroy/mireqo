# Testing

Verdict: **PASS**, after one defect was fixed. Run on 2026-12-25 on this branch merged with `main` at `8a64632`, in the 2 GB VM, at a load of 40 to 80. The independent tester had only read the change, because another session was using the VM; the coordinator, who wrote it, made these runs.

## Found and fixed

- `db:test:up` reported a new container as healthy about 8 seconds too early, and the integration tests then failed with "Connection terminated unexpectedly". First-time setup runs a temporary server that listens only on the local socket, and the check every second caught it. The check now uses TCP (`-h 127.0.0.1`), which that server does not accept.

## Results after the fix

- Three times in a row: `db:test:stop`, `db:test:up` (12 to 16 s until healthy), then `test:integration` (exit 0 in 47, 75 and 83 s).
- `db:test:up` and `db:test:stop` did not touch the development container.
- `db:up` recreated the development container in 13 s. Row counts and content hashes of its events, source records, areas and migrations were the same before and after.
- Once healthy, the checks ran one minute apart. The idle test database used 0.5 CPU s per minute over three minutes.

## Not explained

- The VM refused connections for some minutes around 21:38 on the same day, at 2 GB. The session using it found no out-of-memory, hung-task or lockup message in the guest's journal. The cause is unknown.
