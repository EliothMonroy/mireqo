# Review

## Verdict: Successful

Reviewed the uncommitted change against [plan.md](plan.md) and [testing.md](testing.md).

- Assertions are unchanged except for one wait, which now waits for the condition it used to check after one tick.
- `--forceExit` keeps the exit code and the open-handle notice.

## Delivery

The coordinator reviewed and delivered this change. `changelog.md` is updated once after merging; see [decisions.md](decisions.md). The pull request's `check` run must pass before merging.
