# Startup restore review

**Verdict: Successful.** The number of saved events no longer delays the first screen, and restoring them no longer holds the JS thread in one long block.

Reviewed: the uncommitted tree on `06456ea`, state `42974fd90aa01a97553ccb1b6fbf32642bf02594`, which I computed again and which is the state the tester passed.

## Assessment

- **Launch order:** correct. Appearance is still read first, then the area. The preference reads never reject, so saved events are restored even when they fail. No screen needs saved events to open.
- **Slices in `hydrate`:** understandable and correct. The time is checked before each row, so a slice ends at most one row late. A handful of events never yields. Nothing is published before the last row, and an error anywhere fails the whole restore, as before. A second call joins the running one.
- **Held details:** needed, because a screen can now receive details before the store knows what is saved. They are applied through the usual `enrich` rules. Correct and tested, but not the shortest form (finding 1).
- **Contracts:** the shared schemas remain the authority. The details schema contains the same area, event and demo schemas that were checked a second time. `checkEventSemantics` is the old code, moved, and both parsers call it. The tester found no different verdict in 277,762 inputs.
- **Event screen:** three lines, needed so that an event that may be saved is not reported as missing.
- **Scope:** only what the plan names, plus the event screen for the tester's defects D1 and D2.

## Evidence

I recomputed the tables from the raw results of the implementer and the tester. The numbers in the records match them, each run ended with the right area and number of events, and before and after use the same database.

The claims are honest:

- 10x holds only for the time until the area is known: from about 50 to 100 saved with details, about 200 for summaries. With a handful it is about 2x, or 2 to 4 ms.
- The longest block reaches 10x at 1,000 with details, not at 100.
- Saved itself is not ready 10x sooner, and with Android's timers can be ready later.
- No gain is shown for the first card.

The measurements are older than the held details. Those add an empty loop to a launch without early details, so the numbers still apply.

## Findings

None prevents success. Both are optional simplifications.

1. `saved-store.ts`, `enrich`: a plain list of early snapshots, passed to `enrich` in order once ready, would give the same final state without comparing times twice. It could write one event more than once if several answers for it arrive before ready, which one test now excludes.
2. `preference-sqlite.ts`: a `ready` flag would be enough in place of the `setups` counter, if a later retry need not repeat a setup that succeeded. The counter keeps the behavior of `main` there.

## For the merge

`saved-refresh` changes `SavedStorage.write` to take a list and moves the rules of `enrich` into `enrichAll`. Whichever is merged second must keep the hold for early details in `enrich`, before it calls `enrichAll`, and adapt the `write` fakes in the new tests here. Git will not report the second part as a conflict.

## Not verified

A phone or emulator, the native bridge, React rendering between slices, and the database integration tests. The coordinator is measuring on Android; the result belongs in the PR.

## Delivery

Committed on the feature branch and rebased on `main` at `4ceaf4b` by the reviewer. The coordinator pushes, opens the PR and cleans up.
