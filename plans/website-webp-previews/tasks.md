# Website WebP previews tasks

| ID  | Outcome                                             | Depends on | Owner            | Status |
| --- | --------------------------------------------------- | ---------- | ---------------- | ------ |
| T01 | Bytes loaded before the change                      | None       | Implementer      | Done   |
| T02 | WebP previews, page, server type and tests          | T01        | Implementer      | Done   |
| T03 | Visual comparison and bytes loaded after the change | T02        | Implementer      | Done   |
| T04 | Independent verification                            | T03        | Tester           | Done   |
| T05 | Review, `changelog.md`, commit and pull request     | T04        | Reviewer         | Done*  |
| T06 | PNG fallback with `<picture>`, by planner decision  | T05        | Implementer      | Done   |
| T07 | Verification, review and commit of T06              | T06        | Tester, reviewer | Done   |

Base: `953ff46` on `main`. Branch `t3/webp-website-previews`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-fb3c4e89-1d0a04441fc10a3d` (authoritative). No other branches or worktrees.

\* Except `changelog.md`, which the coordinator writes for several changes together.
