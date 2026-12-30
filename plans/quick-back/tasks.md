# Quick Back tasks

| ID  | Outcome                                           | Depends on | Owner       | Status |
| --- | ------------------------------------------------- | ---------- | ----------- | ------ |
| Q01 | Cause, plan and measurement of the fault          | None       | Planner     | Done   |
| Q02 | Update of the package, builds and runs on devices | Q01        | Coordinator | Done   |
| Q03 | Independent verification                          | Q02        | Tester      | Done   |
| Q04 | Review and delivery                               | Q03        | Reviewer    | Done   |

Base: `main` at `ff77666`. Branch `fix/quick-back`, worktree `.worktrees/quick-back` (the authoritative copy).
