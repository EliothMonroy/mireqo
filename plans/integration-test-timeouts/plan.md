# Integration test timeouts plan

## Goal

Let `pnpm test:integration` pass on a busy machine, so that nobody waits for the machine to be idle.

## Evidence

The user asked on 2026-12-25 for an audit of slow tool calls in past agent sessions. The tests connect with the API's limits: 1.5 s to connect and 2 to 2.5 s per query. On 2026-12-24 they failed on those limits while other work loaded the machine. The agent then polled the load average for 69 minutes before running a test that takes 9 seconds on an idle machine.

## Scope

Longer limits for the integration tests only. The API's and worker's limits stay as they are.

## Acceptance criteria

| ID   | Criterion                                                          |
| ---- | ------------------------------------------------------------------ |
| AC01 | The tests pass when the database stalls for 4 seconds during a run |
| AC02 | The API and worker keep a 2-second statement limit                 |
| AC03 | A test that is really stuck still ends                             |
