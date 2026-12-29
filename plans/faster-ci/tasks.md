# Faster CI: tasks

Coordinator, planner and implementer: the main agent. Tester and reviewer: one separate agent each.

| Task                                                  | Status                              |
| ----------------------------------------------------- | ----------------------------------- |
| T1 Measure the parts of a run and the possible wins   | Done                                |
| T2 Parallel jobs, with a test that no step is missing | Implemented                         |
| T3 ARM runners                                        | Implemented as a patch on top of T2 |
| T4 Website deployment in one job                      | Implemented in its own worktree     |
| T5 Independent testing and review                     | See `testing.md` and `review.md`    |

## Branches and worktrees

All in `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/`, based on `0dd99ed`.

| Worktree           | Branch                   | Purpose                                              |
| ------------------ | ------------------------ | ---------------------------------------------------- |
| `ci-parallel-jobs` | `codex/ci-parallel-jobs` | T2, then T3 on `codex/ci-arm-runners`; these records |
| `pages-one-job`    | `codex/pages-one-job`    | T4                                                   |
| `ci-lab`           | `codex/ci-lab`           | Measurements only; pushed, never merged, to delete   |
| `ci-lab-base`      | `codex/ci-lab-base`      | Measurements only; pushed, never merged, to delete   |
