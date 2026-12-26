# Implementation

Measured on the 14-core, 24 GB development Mac on 2026-12-25, with other projects running. CPU seconds are the comparable figure; elapsed times depend on the load.

## Result

- The mobile suite uses about the same CPU: 24.8 s before, 25.8 s after, both with a warm cache.
- Loading the testing library in the setup file adds about 1 CPU s for the whole suite.

## Checks

- Reproduction: with the old script a failing test with an open timer was still running after 45 s; with `--forceExit` it exited 1 after 4 s.
- At background priority with a load near 500, the old limits failed 35 of 96 tests, 33 of them at the 5 s limit. The same run with the new limits did not finish within the time available, so the improvement at that load is not measured.
- At a load of 110 to 220 both old and new limits passed.
