# Idle connections tasks

| ID  | Outcome                                          | Depends on | Owner       | Status |
| --- | ------------------------------------------------ | ---------- | ----------- | ------ |
| T01 | Measurements on unchanged code                   | None       | Implementer | Done   |
| T02 | Failing test, then the 60-second idle time       | T01        | Implementer | Done   |
| T03 | Measurements after, process endings, integration | T02        | Implementer | Done   |
| T07 | Drop a connection after a query timeout          | T03        | Implementer | Done   |
| T04 | Independent verification and review              | T07        | Tester      | Done   |
| T05 | Commit and pull request, without `changelog.md`  | T04        | Reviewer    | Done   |
| T06 | Decide about merging                             | T05        | Owner       | Open   |

Base: `51a3019` (`origin/main`, after #54), first `953ff46`. Branch `t3/keep-idle-connections-60-s`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-813426e3-27c65ba6334250e1` (authoritative). No other branches or worktrees.
