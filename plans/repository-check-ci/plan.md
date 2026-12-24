# Repository check in CI

## Goal

`main` failed `pnpm run check` at the Prettier step and no GitHub Actions workflow ran that check. Fix both so `main` cannot break unnoticed.

## Scope

- Format the files reported by `format:check`, with no content changes.
- Add `.github/workflows/check.yml` running `pnpm run check` on pull requests and pushes to `main`.
- Document the workflow in `build.md`.
- Stabilize the one existing test found to time out under load, without weakening it.

Out of scope: database integration tests in CI, native builds, branch protection, dependency upgrades, app or backend runtime code, and weakening or skipping checks.

## Acceptance criteria

- `mise exec -- pnpm run check` exits 0, including tests.
- The workflow is valid and triggers on pull requests and pushes to `main`.
- Node and pnpm come from `mise.toml` and `packageManager`; Ruby and Java are not installed.
- Frozen-lockfile install, `contents: read`, superseded pull request runs cancelled but not `main` runs, a job timeout, job name `check`, actions pinned to commit SHAs.
- The diff contains only these changes.
