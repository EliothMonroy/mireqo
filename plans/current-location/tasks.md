# Current location tasks

| ID  | Outcome                                                               | Depends on | Owner       | Status                             |
| --- | --------------------------------------------------------------------- | ---------- | ----------- | ---------------------------------- |
| P01 | Plan and decisions                                                    | None       | Planner     | Done                               |
| M01 | Boundary file with its script, and the area finder                    | P01        | Implementer | Done                               |
| M02 | Package, configuration, lookup, button, messages, About and documents | M01        | Implementer | Done                               |
| M03 | Independent verification on the host                                  | M02        | Tester      | Done, see [testing.md](testing.md) |
| M04 | One development build and run for each platform                       | M02        | Coordinator | Done, see [devices.md](devices.md) |
| M05 | Review and delivery                                                   | M03, M04   | Reviewer    | Done, see [review.md](review.md)   |

Base: `origin/main` at `554fa0a`. Branch `feat/current-location`, worktree `.worktrees/current-location` (the authoritative copy).
