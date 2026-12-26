# Review

## Verdict: Successful

Reviewed the uncommitted change against [plan.md](plan.md) and [testing.md](testing.md).

- `check` still builds (and so type-checks) contracts and backend, type-checks every other package, and checks all formatted files.
- The cache is keyed by content, and CI starts without one.

## Delivery

The coordinator reviewed and delivered this change. `changelog.md` is updated once after merging; see [decisions.md](decisions.md). The pull request's `check` run must pass before merging.
