# Testing

Verdict: **PASS**. Tested the uncommitted working tree on `ff2dbb7`, 2026-12-25. Temporary tests were removed.

## Results

- `pnpm run check` (load about 120): exit 0; 214 mobile, 8 tooling, 11 contracts, 5 backend and 8 website tests passed.
- `EventListScreen.states.test.tsx` alone (load rising to 145): 58 of 58 passed.
- Temporary tests with the package's `test` script: a failing test with an open interval exited 1 in 7 s; a file that throws while loading exited 1; a passing test with an open interval exited 0 with Jest's notice.
- A `waitFor` that cannot succeed gave up after 5,006 ms, so the setup file is in effect.
- The replaced wait is not weaker. The test asserts `disabled: true` earlier, so the wait needs a real change to `disabled: false`, and the "Updating results" assertion still follows it.

## Not verified

- Behavior at a load near 500.
- Because `--forceExit` also ends passing runs, a new resource leak shows only as Jest's notice.
