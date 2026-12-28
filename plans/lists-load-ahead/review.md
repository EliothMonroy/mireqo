# Lists load ahead review

**Verdict: Successful.** See all and Search load the next page before the reader reaches the end. Risk: low, with the feel on a phone still to be confirmed.

Reviewed: the uncommitted tree on `abcf721`, state `eda38431cc1c2a41db53c96bc8f8eafeef8c0049`, which I computed again before and after the review and which is the state of the tester's passing full check. I changed only Markdown.

## Assessment

- **The guard:** one remembered value and one condition, simple enough for what it prevents. I found no way for it to stay closed for good. It needs more events than at the last request, the same selection and context, the same width and a height within 200 dp. A failed or dropped page, a refresh and a filter change leave it open. If `loadMore` does nothing because the last render still shows a request, the number of events is unchanged, so the next scroll asks again. The one case left (smaller text removes just what the page added) is recovered by the button.
- **`onEndReached`:** rightly rejected. In both sets of measurements it loaded 1 to 3 extra pages for a reader who stops in the first page, against 1 here, and it would still need code to repeat a lost report. I see no clearly simpler version with the same result.
- **With #40:** the two fit together. A lost page is asked for again after 8 seconds by the request itself, and loading ahead adds nothing because the query is still busy. After 30 seconds the error and its Retry appear, and scrolling does not ask again. A lost answer while the list is being renewed holds back loading ahead for at most 30 seconds; the button works meanwhile.
- **Specs:** "Pagination / More Results" (continuous browsing) and "Incremental Loading" (compact indicator, existing results stay) are met. `architecture.md` does not say when a next page loads, so it needs no change.
- **Scope:** only the two lists, their shared hook and tests. No dependency, API, native or text change.

## Findings

None prevents success.

1. **D2 can cost two pages, not one.** The tester's record says that the guard works from then on. It remembers the height of the placeholders, so once the first page is laid out the height is new and the guard is open. In a temporary unit test (removed), a reader who scrolled the placeholders and was 950 dp down when the second page arrived also got the third before the second was laid out. It stopped there. A reader at 500 dp got only the second. So it is one page more than intended, and at most two pages (about 8 KB) for someone who stops there. It needs scrolling at the moment the first page arrives. Accepted and stated in the PR.
2. **The gain depends on layout time.** With layout 6 or 12 frames late on a 400 ms link, a fast reader waits 6.5 or 2.9 times less, not 10 times. At 6,000 dp/s it is 1.4 to 2.4 times less. The PR now shows these rows next to the best ones.
3. `implementation.md` says that a lost answer has no time limit. That was true on its base and is not since #40.

## Corrections to the PR text

- All three layout delays are shown for each speed, and the summary says where the gain is small.
- The lost answer is described as it is with #40, with the tester's measurement.
- The rule about a page that has just arrived names its exception, the first page.
- Added: the tester's independent results, which are somewhat worse on slow links, and 1,000 events at 400 ms.

## Not verified

A phone: real layout delay, flings, rotation, large text, tablets and screen readers. The Android session is run separately.

## Delivery

Committed on the feature branch and merged with `main` by the reviewer. The full check runs on the merged state; its result is in the PR text. The coordinator pushes, opens the PR and cleans up.
