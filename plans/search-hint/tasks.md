# Search hint tasks

| ID  | Outcome                            | Depends on | Owner       | Status |
| --- | ---------------------------------- | ---------- | ----------- | ------ |
| H01 | Cause, pictures of the fault, plan | None       | Planner     | Done   |
| H02 | Tests, fix, pictures of the result | H01        | Coordinator | Done   |
| H03 | Independent verification           | H02        | Tester      | Done   |
| H04 | Review and delivery                | H03        | Reviewer    | Done   |

Base: `main` at `ad7b009`. Branch `fix/search-hint`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/search-hint` (the authoritative copy).
