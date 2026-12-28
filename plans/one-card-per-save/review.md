# One card per save review

**Verdict: Successful.** Saving draws only the cards of that event, and the app shows the same as on `main`.

**Rating: has a trade-off:** 18 more lines of product code and a second way to read the saved store, for a gain that nobody sees today.

Reviewed: the difference with `main` at `953ff46`, state `92bb77725e8dc4d0677e36f3669c67cdf625ee91`.

## Assessment

- **Correct:** each card reads three simple values, and React compares them by value. The snapshot is still chosen at the tap. `testing.md` has the evidence.
- **Simple:** two files, 27 lines added and 9 removed, no memoized cards, no dependency. `useSavedProblem` already reads the store in this way.
- **Worth it:** yes, but only just. It is smaller than the change accepted for Saved in PR #45, and it cannot leave a card old by comparing its props wrongly, because nothing is compared. The gain is 1 to 2 ms on a Mac.

## Findings

None prevents success.

1. Low, corrected: `architecture.md` said that `useSaved` is for screens that need every saved event, but Event Details uses it for one.
2. Low: `implementation.md` says that the gain grows with the cards loaded in lists. It grows with the cards that are drawn at the time, which the list limits.

## Not verified

Any device.

## Delivery

Committed on `t3/saving-redraws-one-card` with a PR against `main`. The changelog line is in the PR text. The coordinator merges and cleans up.
