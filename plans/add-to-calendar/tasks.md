# Add to calendar tasks

| ID  | Outcome                                                              | Depends on | Owner       | Status |
| --- | -------------------------------------------------------------------- | ---------- | ----------- | ------ |
| P01 | Plan and decisions                                                   | None       | Planner     | Done   |
| M01 | The entry made from an event, with its tests                         | P01        | Implementer | Done   |
| M02 | Package, blocked permissions, button, texts, About, specs, documents | M01        | Implementer | Done   |
| M03 | Independent verification on the host                                 | M02        | Tester      | Done   |
| M04 | One development build and run for each platform                      | M02        | Coordinator | Done   |
| M05 | Review and delivery                                                  | M03, M04   | Reviewer    | Done   |

Base: `main` at `67650c4`. Branch `feat/add-to-calendar`, worktree `.worktrees/add-to-calendar` (the authoritative copy).
