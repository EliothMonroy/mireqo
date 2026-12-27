# Lost answers

The approved plan, as the coordinator gave it to the implementer.

Goal: a request whose answer is lost must not leave a spinner without end. After one lost answer 13 of 14 flows still waited after 121 seconds.

## Do

- In `request()`, send a second GET after 8 seconds if no response headers have arrived, take whichever answers first, and give up at 30 seconds with the existing "could not reach" error and its retry. Limits of 10 and 15 seconds broke a cold launch at a 5-second round trip that works today.
- Only safe GETs. At most one repeat for each request. A success wins at once and cancels the other. A definite answer (400, 404 and other 4xx) is final.
- Changed after the test: while the other attempt is open, a failed one (429, any 5xx, a network error, a broken body) does not end the request. It fails when both have failed or at the limit. If the first attempt fails before the repeat was sent, it fails at once and is not repeated.
- Goal: apart from the 30-second limit, no outcome is worse than on `main`.
- The caller's cancellation cancels everything at once, clears every timer and stays a cancellation. No timer survives a finished request.
- The saved refresh keeps its own 15-second limit and smaller batches and behaves as before.
- After time in the background a request neither fails at once because it was suspended, nor hangs.
- Weigh the server load of the repeat. Slow links that work today keep working: 5-second round trip, 400 kbps, a batch of 50 events, a body that stalls after its headers.
- Say what is known about a dead HTTP/2 connection.

## Verify

Before and after with real routes and sockets for all flows: lost answer, dead link, answer after 9 seconds, drop in mid-body, 5-second round trip, and 20, 100 and 400 ms with unchanged request counts. A test for each rule. The full check once. No device, no new dependency.
