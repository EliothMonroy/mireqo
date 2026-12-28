# Dead connections tasks

| ID  | Outcome                                       | Depends on | Owner       | Status |
| --- | --------------------------------------------- | ---------- | ----------- | ------ |
| T01 | Drop a connection that still waits, with test | None       | Implementer | Done   |
| T02 | Split off the idle time                       | T01        | Coordinator | Done   |
| T03 | Independent verification and review           | T02        | Tester      | Done   |
| T04 | Commit and pull request #58                   | T03        | Reviewer    | Done   |
| T05 | Decide about merging                          | T04        | Owner       | Done   |

Base: `51a3019` (`origin/main`, after #54). Branch `t3/keep-idle-connections-60-s` (named before the split), worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-813426e3-27c65ba6334250e1` (authoritative). No other branches or worktrees.
