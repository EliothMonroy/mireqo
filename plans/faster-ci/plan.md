# Faster CI: plan

Requested by the user on 2026-12-28. Base `0dd99ed`.

**Goal:** the check on GitHub at least 2 times faster, aiming for 4, by running things at the same time. One pull request per win, labeled "CI Win", with the measured improvement, the savings over 30 days and the risk.

## Scope

| Pull request   | Branch                   | Base                     | Change                                                                    |
| -------------- | ------------------------ | ------------------------ | ------------------------------------------------------------------------- |
| Parallel jobs  | `codex/ci-parallel-jobs` | `main`                   | `check.yml` runs in four jobs at once, and `check` passes when all passed |
| ARM runners    | `codex/ci-arm-runners`   | `codex/ci-parallel-jobs` | Those four jobs run on GitHub's ARM machines                              |
| Pages, one job | `codex/pages-one-job`    | `main`                   | The website's test and deployment share one job                           |

No application code, test expectation or tool changes. No native build is needed. Backend, contracts and database are not affected.

## Acceptance

- GitHub runs every step of `pnpm run check` and the same number of tests as before.
- The required check is still called `check`, so branch protection does not change. It fails when any job fails, is cancelled or is skipped.
- `pnpm run check` on the development machine does the same as before.
- A website whose test fails is not published.
- Times come from at least five runs on GitHub, compared with the unchanged workflow at the same hour.
