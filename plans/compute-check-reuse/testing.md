# Testing

Verdict: **PASS**. Tested the uncommitted working tree on `ff2dbb7`, 2026-12-25.

## Found and fixed

- A step that failed with `--force` left the earlier pass of the same files in place, so the next check reported success. `scripts/check.mjs` now deletes that record, and `check.test.mjs` covers the reproduction. All 8 tests in that file passed.

## Results

These full runs were made by the tester before the fix; the implementer reports exit 0 after it.

- `pnpm run check --force` (load 190): exit 0, every step ran, 214 mobile, 15 tooling, 11 contracts, 5 backend and 8 website tests passed.
- `pnpm run check` right after: exit 0, only the build ran, the other four steps were named with their times.
- An unknown option fails instead of being ignored.
- No test or tool in the lint, typecheck or test steps was found that reads a Markdown file. The files read by tests (`static.yml`, the website's public files) are tracked.
- Ignored files: Mobile ESLint ignores `ios`, `android` and `.expo`; Prettier skips files ignored by Git; `dist` is rebuilt every time. No test reads `.env` or `EXPO_PUBLIC_API_URL` by name, and no loading of `.env` was found in jest-expo.
- `node_modules/.pnpm/lock.yaml` exists with the pinned pnpm, so changed packages change the key.

## Limits

- Environment variables (for example `TZ`) and packages edited by hand in `node_modules` are not part of the key.
- The content of a Git repository nested in the tree is not part of the key either (reproduced). None exists here.
