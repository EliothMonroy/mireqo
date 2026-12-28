# Covered app renewal testing

**Result: passed.** Tested on 2026-12-28: uncommitted tree on `953ff46`, state without Markdown `665238e51f7700d6f50cd3b31bf86e8f19440ccc`, the same as in the implementer's record. No application code or permanent test was changed.

## Requests, counted again

Own temporary test at `fetch`, with the real providers and routes, run on this code and on `discovery-session.tsx` of `953ff46`.

| Open screens              | Covered once | Covered 5 times | Return from the background (three orders of states) |
| ------------------------- | ------------ | --------------- | --------------------------------------------------- |
| Discover                  | 6 → 0        | 30 → 0          | 6 → 6                                               |
| One full list             | 7 → 0        | 35 → 0          | 7 → 7                                               |
| One full list, two pages  | 7 → 0        | 35 → 0          | 7 → 7                                               |
| A list and a search       | 8 → 0        | 40 → 0          | 8 → 8                                               |
| Event Details over a list | 7 → 0        | 35 → 0          | 7 → 7                                               |

All equal the implementer's numbers. The column for content that is 2 minutes old was not repeated.

## What React Native 0.86.3 reports (read in its source)

- **iOS:** resigning active gives `inactive`; entering the background and leaving it both give `background`, and a repeated state is not sent again. The app switcher without leaving, Control Center and a permission dialog therefore give `inactive, active`. Locking, or another app in front, gives `background`.
- **Android:** only `active` and `background`, from pause and resume. A permission dialog there is another activity, so answering it **still renews**, as before. The notification shade sends nothing.
- **Started in the background:** `currentState` is `background`, so the flag starts as true. The first context is requested in the same commit that adds the listener, so an event before that cannot be missed with old content on screen.

## Tried to break it

Same steps on both versions:

- **Same result:** area chosen while away, or before leaving; connection back while covered, in the same tick as `active`, or just after; pull to refresh that hangs; an answer that fails after uncovering; a failed list of another area; a failed next page, left and opened again (Query marks it as stale, so it loads); API restarted while the app was away.
- **Random walks:** 250 of 14 steps (cover, leave, network, date, list, next page, hanging answers), and 120 that also restart the API. Each ended online and uncovered. Errors, retry buttons, empty screens and "Updating" notices at the end were the same in all 370. Requests: 5,729 → 4,578 and 2,648 → 2,155.
- **Midnight:** passing while covered loads the new day. A renewal that fails then is repeated on uncovering.

**Three differences where the old code was better:**

1. **Restarted API.** Its old tokens are refused. Before, covering the app renewed them without notice. Now the next page or date shows "This list is out of date" with a button, as it always did for a person who had not covered the app. One tap, or covering the app once more, solves it.
2. **Just after midnight.** Uncovering 2 seconds after midnight showed the new day at once; now the timer does, within 15 seconds.
3. **Phone clock set a day ahead** and the app then left open over the real midnight. The timer has already used its one request for that day, so the old day stays until a refresh or a return from the background. This fault of the timer existed; covering the app used to hide it.

## Deliberate faults

Five, each caught by `reconnect.test.tsx`: no exception for unsettled requests (2 tests fail), only failed ones (1), flag starts as false (1), flag never reset (3), only the previous state compared (1).

## Checks

`CI=true mise exec -- pnpm run check`: exit 0. Lint, types and tests were taken from the implementer's pass on the same files (625 mobile tests). No integration tests: the backend is unchanged.

## Not verified

No iPhone or simulator: the states come from the source, not from a phone. Database trips were not measured.
