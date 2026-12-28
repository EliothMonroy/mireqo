# Covered app renewal tasks

| ID  | Outcome                                              | Depends on | Owner       | Status |
| --- | ---------------------------------------------------- | ---------- | ----------- | ------ |
| T01 | Requests counted on unchanged code                   | None       | Implementer | Done   |
| T02 | Failing tests, then the change                       | T01        | Implementer | Done   |
| T03 | Two existing tests corrected, midnight failure cause | T02        | Implementer | Done   |
| T04 | Requests counted again, architecture, full check     | T03        | Implementer | Done   |
| T05 | Independent verification                             | T04        | Tester      | Done   |
| T06 | Review and delivery; `changelog.md` by coordinator   | T05        | Reviewer    | Done   |

Base: `953ff46`. Branch `t3/no-renewal-when-the-app-was-only-covered`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-b313f85b-3261e0fbe6355d3f` (authoritative). No other branches or worktrees. Another change to `discovery-session.tsx` follows this one.
