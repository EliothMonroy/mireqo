# Launch context early tasks

| ID  | Outcome                                             | Depends on | Owner       | Status                              |
| --- | --------------------------------------------------- | ---------- | ----------- | ----------------------------------- |
| T01 | Measurements before                                 | None       | Implementer | Done                                |
| T02 | Failing tests, then the early request               | T01        | Implementer | Done                                |
| T03 | Measurements after, full check, merge check, record | T02        | Implementer | Done                                |
| T04 | Independent verification                            | T03        | Tester      | Done                                |
| T05 | Review and delivery, including `changelog.md`       | T04        | Reviewer    | Done; changelog line in the PR text |

Base: `main` at `51a3019`. Branch `t3/ask-for-areas-and-context-together`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-ac1dc65f-eb7d4595de9ab878` (authoritative). No other branches or worktrees.
