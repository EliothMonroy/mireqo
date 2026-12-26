# Testing

**Result: passed.**

Tested state: uncommitted changes on `ff2dbb7`, including untracked files, on 2026-12-25, after the wording changes from the first test round. Documentation only: read against the rest of `implement_new_feature.md`, `planner.md`, `implementer.md`, `tester.md` and `reviewer.md`.

| ID   | Result | Evidence                                                                                                                                                                                                      |
| ---- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass   | Fixed sleeps: rules 1 and 2. The run that did not exit: rule 3. Waiting for the load average is out of scope, as the plan says. The session figures in the plan were not recounted                            |
| AC02 | Pass   | No rule waives or shortens a required check. Work during a check may not change the files being checked, so the evidence still applies to one state, as `tester.md` and "Verification and completion" require |

## Resolved suggestions

- Rule 1 now excludes work that changes the files being checked.
- The time limit in rule 3 now leaves room for a busy machine.

## Other checks

- `pnpm run check`: the coordinator ran it on this state with exit 0. It was not repeated here.
- The section does not contradict the compute budget in `codex/compute-agent-budget`, which also asks for a time limit on long commands. Both branches add a section to `implement_new_feature.md`, so the second one to merge may need a check of the combined text.

## Not verified

Whether agents follow the rules.
