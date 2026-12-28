# Faster CI: implementation

Base `0dd99ed`. Branches and worktrees are in `tasks.md`.

## Parallel jobs

- `check.yml`: one job became four that start together: `lint format:check`, `typecheck test:packages`, `mobile 1` and `mobile 2`. The checks of one job run side by side, each with its own log. `check` waits for the four on GitHub's smallest runner and fails unless every one succeeded.
- `git fetch` instead of `actions/checkout`: 3 of about 130 fetches hung in the measurements, one for 64 s. A fetch is now stopped after 5 s and tried again. More jobs meet this more often.
- Jest runs four files at a time on GitHub instead of three, because nothing else runs on that machine now. Its cache is saved by `main` only, so pull requests spend no time on it. The Prettier cache is gone.
- `package.json`: `test` is now `test:packages` and the mobile tests, in the same order as before, so that GitHub can run them apart.
- `scripts/check-workflow.test.mjs` fails when a step of `scripts/check.mjs` is missing from the workflow, when a part of the tests would not run, or when `check` could pass without every job.

## ARM runners

The four jobs run on `ubuntu-26.04-arm`, which has the same size (4 processors, 16 GB) and is also free for public repositories. All tests pass there, with the same counts.

## Pages in one job

`static.yml` tests the page and deploys it in one job. The test comes before the upload; `scripts/pages-workflow.test.mjs` checks this order and that there is one job. A failed test now shows as a failed deployment in GitHub's list of deployments. The page that is online stays.

## Time

From the first job being created to `check` ending, with filled caches, on 2026-12-28. The baseline is the unchanged workflow of `main` on its own branch.

| Workflow             | Runs in seconds                            | Median |
| -------------------- | ------------------------------------------ | ------ |
| `main` as it was     | 53, 56, 60, 63, 66, 66, 71, 73, 75, 76, 77 | 66     |
| Parallel jobs        | 43, 45, 45, 46, 48, 53                     | 46     |
| Parallel jobs on ARM | 35, 37, 37, 38, 38, 42                     | 38     |
| One job on ARM       | 43, 57, 58, 58, 61                         | 58     |

The median pull request run of the 30 days before was 113 s, mostly from before the tests ran in parallel (#61).

What is left of 38 s: about 5 s until the runners start, 10 s to set up each, 10 to 12 s for the longest checks, and 7 s for `check`. The fixed parts alone take about 20 s, so 4 times faster than 66 s is not possible with this setup.

## Checks

- `pnpm run check` passed on the final state of the parallel jobs: 611 mobile, 50 scripts, 17 backend, 12 contracts and 9 website tests. State without Markdown: `e170d649e712467d7c17e52dc0546124eaca127c`. It also passed on the Pages change: `e9aabbe82fa5bd8e85c3ea3eb3453e857f06b9d3`.
- On GitHub, a missing script made its job fail and then `check` (run 52401593450).
- Not measured: the Pages workflow, because GitHub deploys only from `main`.
