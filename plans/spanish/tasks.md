# Spanish tasks

| ID  | Outcome                                                                                      | Depends on | Owner       | Status |
| --- | -------------------------------------------------------------------------------------------- | ---------- | ----------- | ------ |
| P01 | Plan, decisions and wording                                                                  | None       | Planner     | Done   |
| M01 | All English texts in `src/text`, with the lint rule. Nothing a person sees changes           | P01        | Implementer | Done   |
| M02 | Choice of language, Spanish texts, formats, areas, categories, reminders, restart on Android | M01        | Implementer | Done   |
| M03 | Package, `app.json`, Spanish text of the location question, documents                        | P01        | Implementer | Done   |
| M04 | Spanish demonstration events with their backend tests                                        | P01, Q03   | Implementer | Done   |
| M05 | Independent verification on the host                                                         | M01 to M04 | Tester      | Done   |
| M06 | One development build and run for each platform                                              | M01 to M04 | Coordinator | Done   |
| M07 | Review and delivery                                                                          | M05, M06   | Reviewer    | Done   |

Base: `origin/main` at `16129c4`. Branch `feat/spanish`, worktree `.worktrees/spanish` (the authoritative copy).
