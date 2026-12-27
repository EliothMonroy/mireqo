# Saved tick tasks

| ID  | Outcome                                                   | Depends on | Owner       | Status |
| --- | --------------------------------------------------------- | ---------- | ----------- | ------ |
| T01 | Reused formatters, sort keys kept with each snapshot      | None       | Implementer | Done   |
| T02 | Clock that renders only on a change and stops when hidden | T01        | Implementer | Done   |
| T03 | Virtualized Saved list with memoized rows                 | T02        | Implementer | Moved  |
| T04 | Before/after measurements, bundle check, architecture     | T03        | Implementer | Done   |
| T05 | Independent verification                                  | T04        | Tester      | Done   |
| T06 | Before/after on the Android emulator, with the list       | T04        | Coordinator | Done   |
| T07 | Review and commit, including `changelog.md`               | T05        | Reviewer    | Done   |

T03 is now a separate change, `saved-list`, which builds on this one. Here Saved keeps the scroll view and layout of `main`. `testing.md` and `review.md` describe this smaller version. It was not measured on a device without the list.

Base: `06456ea`, with `main` at `abcf721` merged in. Branch `t3/10wh-fix-saved-one-second-tick`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-8ece1cfb-fb621ae39b4c3346` (authoritative). No other branches or worktrees.
