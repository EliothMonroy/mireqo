# One trip listings tasks

| ID  | Outcome                                          | Depends on | Owner       | Status |
| --- | ------------------------------------------------ | ---------- | ----------- | ------ |
| T01 | Measurements of the unchanged code               | None       | Implementer | Done   |
| T02 | Tests for statements per request and error cases | None       | Implementer | Done   |
| T03 | One statement for both listings                  | T02        | Implementer | Done   |
| T04 | Measurements, comparison, `architecture.md`      | T03        | Implementer | Done   |
| T05 | Independent verification, review, commit and PR  | T04        | Reviewer    | Done   |

Base: `main` at `953ff46`. Branch `t3/one-trip-for-discovery-and-search`, worktree `~/.t3/worktrees/mireqo/t3-af1385b9-1b540730fe82d207` (authoritative). No other branches or worktrees.
