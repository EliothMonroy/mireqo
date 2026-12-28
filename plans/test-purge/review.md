# Test purge: review

**Verdict: successful.** Both findings of the first round are resolved. CI wall time is not part of this verdict: it can only be measured on the pull request (T08).

Reviewed: the whole uncommitted diff against `89ecffe`, then the changes after the first round. Hash without Markdown: `2c1d340836e3b5b0e09e416c90482ce3f40acda0`, the same as the last full check in `implementation.md`, which was not repeated.

## Findings

| ID  | Finding                                                                                                                                                                                                                                                                                            | State                                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| R01 | The deleted test of the database time limits was the only unit test that noticed a missing limit. Without `connectionTimeoutMillis`, the other 16 passed, and `pg` waits for a connection without end. `architecture.md` line 343 depends on this limit, because the app may send a request twice. | Resolved. The test is back unchanged, and all 17 backend unit tests pass. Counts and reasons are corrected |
| R02 | `testing.md` described gaps that were already closed.                                                                                                                                                                                                                                              | Resolved. It describes the present state                                                                   |

## Checked without a finding

- **Other deletions:** no other harmful cut found. The two trimmed event IDs are covered by the contract tests: with a loose ID pattern, three of those fail. The website cuts lose cover, but that is recorded openly.
- **Good tests:** the list adds up to 100. No change to one of them was seen in the diff.
- **Workers:** Jest reports 1 worker locally, 3 with `GITHUB_ACTIONS=true`, and 1 when `--runInBand` is added. `check.mjs` passes the variable on. `build.md` says the same, and the command in `implement_new_feature.md` is still right.
- **Node:** every pin is 24.24.0. `check.yml` reads `mise.toml`. The V8 fix (nodejs/node#65753) is in the notes of 24.22.0, as D04 says.
- **Scope:** no application code changed. The Node upgrade is needed for the workers and explained in D04.
- **Measurements:** the ten runs after and the 20 runs with three workers had 611 mobile tests, the final number. They ran before the last three things were put back, so they say 696 tests, not 697.

## Suggestions

- The new line in `changelog.md` says that pull requests are checked faster. That is not measured on GitHub yet. Correct the line if T08 does not confirm it.
- The local 39.5 s → 35.0 s includes the new Node version. Say so in the pull request, or it reads as the gain from fewer tests alone.
- Merging changes `static.yml`, which starts a new deploy of the website with the same content. Mention it in the pull request.
