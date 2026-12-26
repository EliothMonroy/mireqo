# Event reminders tasks

| ID  | Outcome                                                                 | Depends on    | Owner                | Status |
| --- | ----------------------------------------------------------------------- | ------------- | -------------------- | ------ |
| P01 | Plan and decisions                                                      | None          | Coordinator, planner | Done   |
| M01 | Rules, stored choice, scheduling, near-event refresh, tests             | P01, approval | Implementer          | Done   |
| M02 | Settings group, Saved card, opening from a tap, privacy text, documents | M01           | Implementer          | Done   |
| M03 | Dependency and native configuration                                     | P01, approval | Implementer          | Done   |
| M04 | Independent host verification                                           | M02, M03      | Tester               | Done   |
| M05 | One build for each platform, Android and iOS runs, review and delivery  | M04           | Coordinator          | Done   |

Base: `origin/main` at `490e81f`. Branch `feat/event-reminders`, worktree `.worktrees/event-reminders`.
