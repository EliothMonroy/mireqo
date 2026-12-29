# Broken links tasks

| ID  | Outcome                              | Depends on | Owner       | Status                             |
| --- | ------------------------------------ | ---------- | ----------- | ---------------------------------- |
| P01 | Plan and decisions                   | None       | Planner     | Done                               |
| M01 | Page, option, tests, documents       | P01        | Implementer | Done                               |
| M02 | Independent verification on the host | M01        | Tester      | Done, see [testing.md](testing.md) |
| M03 | iPhone and Android runs              | M01        | Coordinator | Done, see [devices.md](devices.md) |
| M04 | Review and delivery                  | M02, M03   | Reviewer    | Done, see [review.md](review.md)   |

Base: `origin/main` at `1d6fcd7`. Branch `feat/broken-links`, worktree `.worktrees/broken-links` (the authoritative copy).
