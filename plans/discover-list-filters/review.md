# Discover list filters review

## Verdict: Successful

Reviewed the change on base `e21bf4b2bb23f3190bc8396e5b0def19dcf27f35` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- Lists read the search endpoint. An integration check holds it to the same events and order as `/v1/discovery/events` for every Discover scope. No backend, contract or dependency change.
- The filter button, chips and sheet moved to `ui` and are shared. Search's rendered output matched the base in 12 states, and its tests are unchanged.
- The condition in a list's title is applied last in the request, so no filter can replace it.
- Independent testing found no defects. The device run found one spacing defect, which the coordinator fixed.

### Follow-ups outside this change

- iOS builds made with Xcode 27 stop at launch on iOS 27 (see testing.md).
- A custom date that passes at midnight stays applied, in lists and in Search.
- Returning to the app reloads results from the first page, in lists and in Search.
