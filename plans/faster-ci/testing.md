# Faster CI: testing

Tested on 2026-12-28, base `0dd99ed`, uncommitted changes. States are the hash without Markdown from `implement_new_feature.md`. No device, database or native build is affected.

| Change         | Result | Tested state                                                   |
| -------------- | ------ | -------------------------------------------------------------- |
| Parallel jobs  | Passed | `e170d649e712467d7c17e52dc0546124eaca127c`                     |
| ARM runners    | Passed | `arm-runners.patch` applied to a copy of the parallel jobs     |
| Pages, one job | Passed | `e9aabbe82fa5bd8e85c3ea3eb3453e857f06b9d3` in its own worktree |

## Parallel jobs

**Same checks as before.** The logs of run 52404414564 (new) and 52401815177 (`main`) show the same build, lint, typecheck and format commands. Both ran 611 mobile tests in the same 65 files, 17 backend, 12 contracts and 9 website tests. The scripts have 50 tests instead of 48, because of the two new ones. GitHub skips one script test, which needs Xcode, in both.

**The measured workflow is the real one.** `finalx64.yml` differs from `check.yml` only in name, trigger, concurrency group and cache prefix. The measured copy has an older version of `scripts/check-workflow.test.mjs`; all other files except Markdown are equal.

**`check` cannot pass by mistake.** Its script, run with `bash -e`, passes only when every result is `success`. It fails for `failure`, `cancelled`, `skipped`, an empty list and an empty value. On GitHub, run 52401593450 had one failed job and `check` failed.

**A failing check is reported.** The "Check" script ran with a fake `pnpm`: the first, the second or both fail, early or late, or are killed by SIGKILL or SIGTERM. It always ended with 1, printed both logs and named the failed check.

**Checkout.** The script fetched the merge commit of pull request 61 without credentials and checked out exactly that commit. It recovers when the first fetch hangs or two fail. When all fail or hang, it ends with an error and checks out nothing. Repeating a stopped fetch also worked on GitHub, with an earlier limit of 20 s: in runs 52403082821 (attempt 4) and 52403082715 (attempt 3) one checkout each took 22.5 s, which is that limit, the pause of 2 s and a normal fetch, and then succeeded.

**Cache.** Read in the source of the pinned action and in the logs: `main` always saves; a pull request saves only when no entry matched, and the key contains the hash of the lockfile and `mise.toml`. A failed save does not fail the job.

**Local check.** The full local check of `implementation.md` covers the same state, so it was not repeated. `test` runs the same tests, now with the mobile tests last.

**Planted faults.** `scripts/check-workflow.test.mjs` passes on the current state and fails for each of these, planted one at a time in a copy:

- `lint` missing from the workflow
- a job missing from `needs`
- `always()` removed from `check`
- `check` satisfied with one success instead of all
- `continue-on-error: true` on a job
- a new step only in `scripts/check.mjs`
- `test` without `test:packages`, without the mobile tests, or with a third command
- `--shard=1/2` for both mobile jobs

## ARM runners

The patch applies without conflict and changes only the runner of the four jobs, `build.md` and the changelog. `finalarm.yml` differs from the result only in name, trigger, concurrency group and cache prefix. Run 52404414860 ran the same tests in the same files as above, all passing. The cache key contains the processor type, so x64 and ARM entries do not mix. `scripts/check-workflow.test.mjs` and Prettier pass with the patch.

## Pages in one job

- The full local check of `implementation.md` covers the same state, so it was not repeated.
- A page whose test fails is not published: the test is a step before the upload, and no step has `if` or `continue-on-error`, so GitHub skips the rest.
- `scripts/pages-workflow.test.mjs` fails when the test comes after the upload and when the test and the deployment are in separate jobs.
- In the last seven runs with two jobs, 10 to 24 s passed between the end of the test and the first step after checkout of the deployment. This agrees with the changelog.

## Times

Recalculated from GitHub's job times, from the first job created to `check` ending. All values in `implementation.md` are right. The exact medians are 66 s, 45.5 s and 37.5 s, and 58 s for one job on ARM. The 67 successful pull request runs of the last 30 days have a median of 113 s.

## Not verified

- The new workflow on a `pull_request` event, and a pull request that starts from the cache of `main`. The measurements ran on `push`. The first pull request will show both.
- The current fetch limits of 5, 15 and 90 s on GitHub's machines, because no fetch hung in the final runs. They were tested on macOS, with the last one shortened to 8 s.
- The Pages workflow on GitHub, which deploys only from `main`.
