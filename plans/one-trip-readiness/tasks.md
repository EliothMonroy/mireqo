# One-trip readiness tasks

| ID  | Outcome                                             | Depends on | Owner       | Status |
| --- | --------------------------------------------------- | ---------- | ----------- | ------ |
| T01 | Baseline, and tests for one statement and breakage  | None       | Implementer | Done   |
| T02 | One statement in `ready()`                          | T01        | Implementer | Done   |
| T03 | Proof in a temporary database, "after" numbers      | T02        | Implementer | Done   |
| T04 | Independent verification                            | T03        | Tester      | Done   |
| T05 | Review and delivery; one changelog line comes later | T04        | Reviewer    | Done   |

Base: `main` at `953ff46`. Branch `t3/readiness-check-in-one-trip`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-19eaf652-97e3f2d8916e2924` (authoritative). No other branches, worktrees or running processes.
