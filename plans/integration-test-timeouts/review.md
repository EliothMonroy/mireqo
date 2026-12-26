# Integration test timeouts review

## Verdict: Successful

Second round, on 2026-12-25. Reviewed commit `5da34cf` on `8a64632` against [plan.md](plan.md), [decisions.md](decisions.md), [implementation.md](implementation.md) and [testing.md](testing.md). No database was used; the results with a database are the tester's and implementer's.

### Finding from the first round

- **F1, AC03: fixed.** The test starts listening for the end of the lock process as soon as it is started, so an early exit is no longer missed. A process that fails at once now ends the test at once with `Lock child ended before it held the lock`. The same block from `main` was still waiting after 12 s.

### Checked in this round

- The block was run on its own with a stand-in for the lock process; see "Second round" in [testing.md](testing.md). Every case ended, with the right cause and no unhandled rejection.
- The normal path is unchanged: when the process holds the lock and is then killed, the later end of the process has no effect on the result.
- The error output of the lock process is now shown, as suggested in the first round.
- AC01 and AC02: the limits are the same as in the first round, so that evidence still applies. The implementer also repeated a 4 s stall and a normal run with the fix.
- `implementation.md` now describes `build.md` correctly.
- The full `pnpm run check` on this commit is run by the coordinator and was not repeated here.

### Suggestions

None open.

## Delivery

Delivered as a pull request from this branch, not merged. The changelog line is left out, because parallel pull requests would conflict on it.
