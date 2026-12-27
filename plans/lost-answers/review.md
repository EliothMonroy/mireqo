# Lost answers review

**Verdict: Successful.** One lost answer no longer leaves a spinner without end. Risk: low with today's API.

Reviewed: the uncommitted tree on `abcf721`, state `6f0f4e181aae2d9bcf5d0fd1c8ff3416a965cb76`, which I computed again before and after the review and which is the state of the passing full check. I changed only Markdown, so I did not repeat that check. I ran the six affected test files: 91 tests pass.

## Assessment

- **Race and cancellation:** every way out (answer, refusal, last failure, limit, cancellation) clears the interval and removes the listener. An attempt that is no longer open cannot settle the request, and its late rejection is caught. At the limit the request ends itself, so it does not depend on how the native fetch reports a cancellation. A cancellation by the caller does depend on it, as on `main`.
- **Simplicity:** one small module and one flag, `ownLimit`. The flag is needed because the saved refresh repeats with a smaller batch. No dependency, API or native change.
- **Overload:** the 145 failures come from a model without a waiting limit. In today's API `pg-pool` refuses a request after 1.5 s in its queue (`connectionTimeoutMillis`), and each statement ends after 2 s. I ran the tester's model again with that limit, at 600, 900 and 2,000 ms per query (n = 1): no repeat was sent, and `main` and this change gave identical results. A search runs several statements in a row, so one request can in theory pass 8 s, but it holds one of only 5 connections. Node itself has no such limit; a queue there or in a proxy was not modelled. "Low" is therefore right for today's API and not for every future one. `architecture.md` now says so.
- **Specs:** they ask for a clear error with a retry and name no times. `architecture.md` matches the behaviour.

## Findings

None prevents success.

1. **Optional: a 404 of the repeat whose body stalls** turns a success at 9 s into an error at 30 s. There is a small fix in `patient-get.ts`: let a refusal of the repeat cancel the first request only once it has been read, and remember in the `catch` that it was a refusal, so that it stays final. I did not try it. The body is a few dozen bytes, normally sent together with the headers, so I do not ask for it now.
2. **Accepted: a 4xx of the repeat replaces a later success.** This is the plan's rule. It needs a change on the server between the two requests.
3. **Accepted: the 30-second limit** ends requests that `main` completed slowly. The launch is affected at 3 kbps, or at 6 kbps with new TLS connections.
4. **Accepted: later errors.** A failure of the first attempt after 8 s can appear as late as 30 s.
5. The change to `const { signal }` in `discovery-catalog.test.ts` is not needed. Harmless.

## Corrections

- **PR text:** launch at a 5-second round trip 25.6 s before (final measurement); event behind five repeats 0.8 instead of 0.9 s before; how long "never" was observed; demo events in memory; times on normal links are equal only within noise. Added: weak links with TLS, two retries with dead connections, the iPhone clock, the longer busy time in the overload model, and the result with today's limit.
- **`architecture.md`:** 429 is not a refusal, and the repeat relies on the API's 1.5-second limit.

## Not verified

A phone, Hermes, a real mobile network, real suspension, HTTP/2, and a real database under load.

## Delivery

Committed on the feature branch by the reviewer. The coordinator pushes, opens the PR and cleans up.
