# Launch screen tasks

| ID  | Outcome                                                                          | Depends on | Owner       | Status                 |
| --- | -------------------------------------------------------------------------------- | ---------- | ----------- | ---------------------- |
| P01 | Plan and decisions                                                               | None       | Planner     | Waiting for Q01 to Q03 |
| M01 | Package, `app.json`, documents, generation and fingerprint checks                | P01        | Implementer | Not started            |
| M02 | Independent host verification                                                    | M01        | Tester      | Not started            |
| M03 | A release and a development build and run for each platform, review and delivery | M02        | Coordinator | Not started            |

Base: `origin/main` at `add9cc1`. Branch `feat/launch-screen`, worktree `.worktrees/launch-screen`.

## Checkpoint, 2026-12-27

The user paused this work after reading the plan ("please create a check point for this I will return to this work later"). Only the plan exists. No package was added, nothing was built, and neither test device was changed for this work.

To resume:

1. Confirm Q01 to Q03 with the user. The recommendations were presented, but not clearly accepted.
2. Update this branch from `origin/main`. Check that the `expo-splash-screen` version still matches the installed Expo SDK, and whether the startup work in PR #36 was merged.
3. Record the answers in `decisions.md`, then start M01.
