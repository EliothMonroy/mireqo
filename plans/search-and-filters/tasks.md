# Search and filters tasks

| ID  | Outcome                                                     | Depends on | Owner                | Status                                             |
| --- | ----------------------------------------------------------- | ---------- | -------------------- | -------------------------------------------------- |
| P01 | Plan and decisions                                          | None       | Coordinator, planner | Done                                               |
| B01 | Search contracts, API, tests and documentation (Part 1)     | P01        | Backend implementer  | Done                                               |
| B02 | Independent verification of Part 1                          | B01        | Backend tester       | Done; T01 fixed and rechecked by the coordinator   |
| B03 | Review and deliver Part 1                                   | B02        | Coordinator          | Done                                               |
| M01 | Mobile Search tab, tests and documentation (Part 2)         | B03        | Mobile implementer   | Done                                               |
| M02 | Independent verification of Part 2, including native checks | M01        | Mobile tester        | Done; native run by the coordinator, defects fixed |
| M03 | Review and deliver Part 2                                   | M02        | Coordinator          | Done                                               |

## Workspace inventory

Each implementer records its base commit, branch and absolute worktree path here.

| Task | Base commit                                | Branch                                       | Worktree                                                                |
| ---- | ------------------------------------------ | -------------------------------------------- | ----------------------------------------------------------------------- |
| B01  | `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27` | `t3/search-api-implementation-part-1`        | `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-feeb46ac-59688f5e35af59be` |
| M01  | `0513471ba1127ef6437141fb861296fc20ba8b60` | `t3/mobile-search-tab-implementation-part-2` | `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-6c5d78d0-d9b2192b8af49634` |
