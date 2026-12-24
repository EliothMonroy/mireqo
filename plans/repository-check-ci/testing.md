# Independent testing (T01)

Verdict: **PASS** for this change, with one pre-existing flaky test (D1) that can turn the new check red.

Tested state: uncommitted worktree on base `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27`.

## Results

- **Formatting:** piping each of the nine base files through Prettier 3.9.6 (`--stdin-filepath`) reproduces the working file byte for byte. A comparison with whitespace and separator dashes normalized also matches.
- **Workflow:** triggers are `pull_request` and pushes to `main`; `contents: read`; job `check`; 15 min timeout. Pull request runs share a group per ref and are cancelled; `main` pushes use `run_id` and are not. `actionlint` 1.7.7 exits 0.
- **Pins:** `gh api .../git/ref/tags/<tag>` returns these commits for `actions/checkout` v7.0.1 and `jdx/mise-action` v5.5.0. The inputs `persist-credentials` and `version` exist at those commits. mise-action defaults `add_shims_to_path`, `env` and `export_path` to true. mise release `v2026.9.1` has Linux x64 assets.
- **Tool selection:** `mise install --dry-run` with an empty data directory lists only Node 24.20.0 and pnpm 12.3.4 with `MISE_DISABLE_TOOLS=ruby,java`, and also Ruby and Java without it.
- **Fail-closed:** with a misformatted `scripts/zz-tester-scratch.mjs`, `CI=true mise exec -- pnpm run check` exited 1 at `format:check`. The file was removed and `git status` and the diff hash matched the earlier state.
- **Linux (arm64):** disposable `ubuntu:24.04` container, 2500 MB, mise 2026.9.1, Ruby and Java disabled. Node and pnpm resolved from shims; no `ruby` or `java`; frozen install exit 0.

## Full check runs

Host load average was about 100 to 500 from other work.

| Run                                  | Exit | Tests                |
| ------------------------------------ | ---- | -------------------- |
| macOS 1, both `dist` folders removed | 1    | 68 of 69 (D1)        |
| macOS 2, both `dist` folders removed | 0    | 69 of 69 mobile      |
| Linux 1, after frozen install        | 0    | 69 of 69 mobile      |
| Linux 2, same container              | 1    | 68 of 69 mobile (D1) |

## D1: flaky retry assertion (pre-existing)

`apps/mobile/src/features/discover/DiscoverySection.test.tsx:65`, test "partial failure keeps successful section visible with scoped retry; empty success is omitted". Test and app code are unchanged from the base.

Reproduce by running `CI=true mise exec -- pnpm run check` repeatedly on a loaded or slow machine. Expected: pass. Actual: `toBeNull()` still receives the "Music" text after `waitFor`'s default 1 s.

Cause: while the element is still present, each failed `toBeNull()` pretty-prints its whole fiber tree. In a scratch copy, the wait took 551 to 766 ms (8 runs) with this assertion and 51 to 52 ms (5 runs) with `expect(view.queryByText('Music') === null).toBe(true)`. It always succeeded with a longer timeout, so this is slowness, not a race. Suggested fix: use a cheap boolean assertion, as in the scratch copy.

## `EventDetailsScreen` offline test

Assessed as slowness, not a race. The fetch and write both reject immediately, retries are off, the test waits for the error text and then awaits `store.settled()`. In 8 isolated runs it passed: 4268 ms on the first (cold transform cache in the scratch copy), 265 to 423 ms afterwards. The cold run is close to the 5 s limit. It passed in all four full runs above.

## Not verified

- The workflow has not run on GitHub Actions; `jdx/mise-action` itself was not executed.
- Linux x64 (the `ubuntu-latest` architecture) was not run.
- Full check on an unloaded machine.
- No database integration or native builds (out of scope).
