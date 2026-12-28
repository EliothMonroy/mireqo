# Launch context early testing

Independent test on 2026-12-28. Tested code: state `8c3cd6607e66db3039f66cb06b94b36a25cae83b`, the one of the implementer's full check (`pnpm run check`, exit 0, 632 mobile tests), which is cited and not repeated. All comparisons ran in temporary copies: unchanged code, this change, PR #55, and both together.

**Result: passed.** The first round found that an hours-old context was used when the areas failed in the same moment as the app came back. That is fixed, and its test is in `reconnect.test.tsx`.

## Compared with the unchanged code

Cards, errors, spinners, visible text and the age of the context that the sections use were the same in all of these, also with PR #55 as the base:

- **1,080 launches:** areas and context each valid, 503, 404, unreachable or unreadable; either first; stored area offered or not; 8 hours away before, between or after the answers; then nothing, a return, a covered app, a reconnect or the button.
- **18 launches in which the areas fail as the app comes back,** just before or just after, with the early context answered, waiting or failed.
- **500 random sequences** of 7 steps (answers, failures, absences of 10 seconds or 8 hours, reconnects, buttons), followed by a recovery.
- A change of area while the early context is under way or answered, then a reconnect, a return and the first area again; a launch from an event link (the route of a reminder tap); Search; interests; first launch without an area; unmount while both wait.
- Areas asked for again while Discover is open (quick, after 40 seconds, failing): the context on screen stays and is not asked for again. No person can do this today: the button shows only when the areas failed.

Only the number of requests differs, and only after a failure or a long absence: in the 1,080 launches one more, or two for an area that is no longer offered. In the random sequences with several failures, up to four. A normal launch sends 7, none twice.

With PR #55, git merges both without a conflict; all 638 mobile tests and the type check pass.

## Time to the first card

Median in ms of 12 launches after 3 discarded, whole app in jest, two runs each.

| Delay per request | Before       | After    | Implementer: before, after   |
| ----------------- | ------------ | -------- | ---------------------------- |
| 100               | 338, 337     | 238, 238 | 331 and 339, 244 and 236     |
| 200               | 629, 624     | 444, 432 | 626 and 649, 433 and 428     |
| 400               | 1,233, 1,243 | 839, 843 | 1,230 and 1,241, 846 and 837 |

The implementer's values for 100 and 400 ms are those of the first version.

## Faults on purpose

| Fault                                            | Caught                                                    |
| ------------------------------------------------ | --------------------------------------------------------- |
| No drop before an attempt                        | Yes, 3 tests; the random sequences also show old contexts |
| No drop after a long absence                     | Yes, 2 tests                                              |
| Dropped after every answer                       | Yes, 8 tests                                              |
| A context that is on screen would be dropped too | No, but no person can reach it (see above)                |

## Not verified

A phone, simulator or emulator, and the real API. If the phone's clock is set back while the app is away during a launch, by about as much as the time away or more, the 30-second rule does not see the absence. This follows from the code and is very unlikely.
