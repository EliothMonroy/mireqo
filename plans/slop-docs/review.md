# Review: Remove old evidence and outdated documents

**Verdict on 2026-12-28: Successful.** The first review asked for two corrections. Both are made and tested, and no finding is open.

- Reviewed: the uncommitted changes in `.worktrees/slop-docs`, branch `codex/slop-docs`, base `6771e47`.
- State without Markdown: `f4f18e8d3ee2d1b58ddbebe013f3b19cd6f32d97`, calculated again and equal to the tested state.

## Findings of the first review, resolved

- **F01, `architecture.md:313`:** the text said that a taken import lock makes a source wait. `runJob` skips the source, and the worker tries it again in its next round. The text now says so.
- **F02, `build.md:114`:** the rule about native folders and development builds had lost native dependencies. They are named again.

The four other corrections by the implementer (`architecture.md:333`, `build.md:209` and `:213`, `assets/README.md:7`) are also right.

## Second review

Every shortened or rewritten passage of `architecture.md`, `build.md`, `implement_new_feature.md`, `implementer.md` and `assets/README.md` was compared with its text at `6771e47`, for new claims and for lost cases. New claims were compared with the code. No further mistake was found.

Remarks, no change asked:

- `build.md:114` is wider than the old text, which asked for a clean native folder only for certain changes. It is the safe choice, and `build.md:112` warns about hand edits just before it.
- The list of modules in `domain`, `data` and `ui` for Search is gone from `architecture.md`. It held no rule, and the folders show it.
- The reason for counting seconds in requests is now only in `patient-get.ts`, and the reason for removing the push entitlement only in `without-push.cjs`.

## What was checked and is right

| Part                   | Result                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Deleted files          | All 182 names, the deleted Markdown records and samples of the logs were read. The kept records have their decisions, results and limits |
| Archived drafts        | Compared with the kept plans: only old status, ownership and table layout differ                                                         |
| Website screenshots    | The three deleted files are equal, byte for byte, to the copies that the website serves                                                  |
| Brand and splash files | All images are present and unchanged. Only the checksum list and the report went                                                         |
| Workflow and persona   | Each removed delivery step is in `reviewer.md`. Each removed delegation rule is in `implement_new_feature.md`. No rule changed           |
| Links and secrets      | Relative Markdown links and anchors: none broken. A pattern search found no secret in the added lines                                    |
| Other files            | Outside Markdown, only `.prettierignore` and the deleted files changed                                                                   |

Limits: the screenshots were not opened one by one, and the logs were not read in full. The full check of this state is cited from `implementation.md`, not repeated. Database integration tests and native builds were not run, because no code changed.

## Delivery

The reviewer commits on `codex/slop-docs`, pushes and opens the PR against `main`. The PR has the commit and the checks. It is not merged.

Not cleaned up on purpose: the worktree and the branch stay, because the coordinator needs them for conflicts with the other PRs of the same audit. No new backlog idea came up.

**Risk: low.**
