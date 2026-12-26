# Stop mobile tests from hanging and failing under load

## Goal

A mobile test run ends when its tests end, and correct code passes on a busy machine.

## Evidence

- One failing test left a timer running and Jest never exited. The agent waited for its 10-minute limit, and the process ran on after that.
- Correct code failed the 5 s test limit or the 1 s `waitFor` limit in at least four earlier runs, and a failed run usually led to another one. Two of two full checks today at a load of about 600 also failed one and three mobile tests on unchanged app code; their causes were not recorded.

## Scope

- `--forceExit` in the mobile test script.
- 30 s for each test and 5 s for `waitFor`.
- Replace a one-tick wait in one Event list test by a wait for the same condition.

Out of scope: Fewer test cases, parallel workers, and shorter polling (measured: no CPU saved).

## Acceptance criteria

- A failing test that leaves a timer behind ends the run with exit code 1.
- No assertion is removed or weakened.
- CPU use does not grow noticeably.
