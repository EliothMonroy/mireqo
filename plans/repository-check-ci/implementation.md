# Implementation

## Changes

- Ran `pnpm run format`: nine `plan.md`, `tasks.md` and `testing.md` files under the three `plans/website-*` layout folders changed (table padding only).
- Added `.github/workflows/check.yml`, using `actions/checkout` v7.0.1 and `jdx/mise-action` v5.5.0 pinned to commit SHAs read with `gh api`.
- Documented the workflow in `build.md`.
- Made one existing wait in `DiscoverySection.test.tsx` cheap to retry after independent testing found it timing out on slow machines (D1 in [testing.md](testing.md)). The assertion is equivalent.

## Verification (macOS arm64)

- `pnpm run format:check` before the change: exit 1, the nine files above.
- `CI=true pnpm run check` after removing the contracts and backend `dist` folders: exit 0.
- Clean copy on a case-sensitive APFS image with `CI=true`: frozen install exit 0. The first `pnpm run check` exited 1 because one test in `EventDetailsScreen.test.tsx` exceeded Jest's 5 s timeout; two reruns exited 0.
- `jest --runInBand --no-cache` twice on the normal disk: 69 of 69 passed. The affected test took 1.65 s when its file ran alone.
- `mise install --dry-run` with an empty data directory and Ruby and Java disabled: only Node 24.20.0 and pnpm 12.3.4.
- `actionlint` 1.7.7 on `check.yml`: exit 0.

## Limitations

- No Linux run: Docker was not running and was not started. The first real run is on GitHub.
- The workflow has not run on GitHub Actions.
- The timeout above happened with a cold cache on a slow disk image while the host was heavily loaded (load average above 10). That test could be flaky on a slow runner; it was left unchanged.
