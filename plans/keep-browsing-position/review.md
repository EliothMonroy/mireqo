# Keep browsing position review

## Verdict: Successful

Reviewed the change on base `009cb9b` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- A new browsing context reloads as many events as were loaded and replaces them in one step. No backend, contract, dependency or native change.
- A custom date is derived from the day of the browsing context, so a passed one cannot be requested, shown or counted.
- Independent testing found three defects (T01 to T03). The device runs found three more. All are fixed and retested.

### Follow-ups outside this change

- iOS: text typed quickly into the search field by the test tool sometimes loses its second letter on first use. Needs its own investigation.
- Android: a list that becomes shorter while its tab is hidden, because a chosen date passed, may look blank until touched. Not reproduced.
- After a failed `Refresh events` at the end of a list, the reason shows only at the top.
- Event Details and Saved still turn the pull spinner on from code.
- Search may need a scroll to resume automatic loading when its end is reached during an update; `Load more events` works.
- Choosing an area again during a list refresh can show `CancelledError`.
