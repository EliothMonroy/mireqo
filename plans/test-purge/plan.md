# Test purge: plan

Requested by the user on 2026-12-28. Base `89ecffe`, branch `task/test-purge`, worktree `.worktrees/test-purge`.

**Goal:** a faster, more reliable check without tests that prove nothing. One PR with numbers from before and after.

## Steps

1. Baseline: the full suite 10 times, CI wall time, and how often CI fails without a fault in the code.
2. History: every failure in CI and in the local agent transcripts of the last 30 days. Tests that caught a real mistake, or that fail on a bug that really existed, are marked good.
3. Triage: small agents mark each other test keep, trim or delete; a second agent tries to refute each delete and trim; the coordinator decides.
4. If CI does not get faster, find what holds it up and fix that too.

## Rules for removing

Delete a test that cannot fail, repeats what the types prove, tests the framework instead of our code, or checks that a removed feature is gone. Trim a part that another test covers. Good tests are never deleted. There is no quota.

## Acceptance

- Each removed test or part has a reason in `implementation.md`.
- No line or branch of the app loses coverage without an explanation.
- The reduced suite passes 10 times in a row, and the check passes on GitHub.
- CI wall time is lower, measured on GitHub.
