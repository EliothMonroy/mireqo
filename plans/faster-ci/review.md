# Faster CI: review

Reviewed on 2026-12-28 against `main` at `0dd99ed`. The hashes without Markdown of both worktrees equal the tested states in `testing.md`, so the full local check was not repeated.

| Change         | Verdict        |
| -------------- | -------------- |
| Parallel jobs  | **Successful** |
| ARM runners    | **Successful** |
| Pages, one job | **Successful** |

No finding prevents success.

## What was checked

- **Nothing is lost.** The GitHub logs of runs 52404414564 and 52404414860 show 311 + 300 mobile tests in 33 + 32 files, and 50, 17, 12 and 9 others, all passing. The one skipped script test needs Xcode.
- **Required check.** Branch protection requires only `check`, from GitHub Actions. The job always runs and accepts only `success`. In run 52401593450 one job failed and `check` failed.
- **Checks side by side.** Lint, typecheck, format and the package tests write no file that another one reads: every typecheck has `noEmit`, and the script tests write to temporary folders.
- **Security.** The token stays read-only and the fetch uses no credentials. The matrix reaches the shell through an environment variable, and actions are pinned as before. A pull request's cache is not visible to `main`.
- **Pages.** The permissions already applied to the whole workflow, so the test gets no new token permission. It now runs inside the `github-pages` environment, which has no approval rule, only a branch rule.
- **Numbers.** The medians, the 113 runs in 30 days, the machine time and the cost agree with GitHub's data and price list. The first runs of the final workflows, with empty caches, took 54 s and 49 s, about 10 s more than later ones.

## Notes, no change needed

- `implementation.md` says that `test` keeps its order. More exactly, the mobile tests now start after all others, where pnpm ran them beside the backend tests. The same tests run.
- The guard tests read the workflows as text. They catch the likely mistakes listed in `testing.md`, not every possible edit.
- `ubuntu-26.04-arm` does not move to newer Ubuntu versions by itself. The pull request says so.
- The gain of the Pages change is an estimate until the first deployment after its merge.

## Delivery

Three pull requests, as in `plan.md`. The ARM one is based on the branch of the parallel jobs. Commit IDs and links are in the pull requests and the final report. Merging is not authorized. The coordinator removes the worktrees and the measurement branches after the last measurements.
