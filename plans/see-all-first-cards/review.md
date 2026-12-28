# Review: See all starts with the events already shown

**Verdict: Successful.** Worth merging, though not by much. Risk: low to medium.

Reviewed: the uncommitted difference to `6662c19` (head of #44), state `9d95bb892aaaec1e1a91deabf41917e8500656c1`. The reviewer changed only Markdown.

## First round

Two changes were required on `83aed840900692592e471db17510864de819d562`; both are made, and nothing else changed:

1. The API code did not say that discovery and search must filter and order alike. Comments in `discovery.ts` and `search.ts` now say it and name the test that compares them.
2. `search-results.ts` had three overlapping definitions of "only the known events". It now has one, `partial`.

## Is it worth its complexity?

**Yes, but not by much.** The cost is 108 added and 25 removed product lines (6 of them API comments), one new list state (`partial`), a count that can be unknown, and a rule between two API queries. That state already caused one defect.

- On a fast connection nobody notices it. At 400 ms, or at 100 ms with a new connection, 0.2 to 0.3 seconds of grey boxes disappear; at 400 ms with a new connection, 1.1 seconds. The best gain on the device is 7.5x, so it misses the hunt's 10x.
- What decides it is the rest: offline or after a failure, the list shows events instead of only an error, which "Error State" in the feature spec and ui-spec 62 ask for, and the cards no longer jump when the page arrives.
- If the two queries ever differ, the first cards change when the page arrives. Nothing wrong stays on screen.

I found no clearly simpler design. Writing the events into the cache would need more code to keep them apart from a real page.

## Checked

- **D1:** repaired; see `testing.md` for the 32 cases.
- **"Retry loading more" for a failed first page:** right. No spec sets the wording. The reader sees two events and was waiting for more below them, so the label describes what the tap does for them. "Try again" at the top fits the whole list.
- **Numbers:** the medians and ranges were computed again from the raw device and test data and match, as do the 1,551 comparisons and the 26 tests.
- **Full check:** the implementer's run on this state passed (571 mobile tests). Not repeated, because neither the review nor a merge changed the state.

## Not verified

An iPhone, a real phone, a screen reader, the repair on a device, and the complete integration suite.

## Delivery

Committed on the feature branch by the reviewer. `origin/main` was already contained. The coordinator pushes, opens the PR, stacked on #44, and cleans up.
