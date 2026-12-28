# Launch context early implementation

## Changes

| File                                              | Change                                                                                                                                             |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile/src/data/discovery-session.tsx`      | An effect asks for the stored area's context while the areas load; the areas query drops an old one, before it asks and after more than 30 seconds |
| `apps/mobile/src/data/discovery-session.test.tsx` | The two tests named in the plan                                                                                                                    |
| `apps/mobile/src/test/reconnect.test.tsx`         | Thirteen launch tests with the whole app, one of them from the review; the offline launch now counts five cards                                    |
| `architecture.md`                                 | A paragraph on the early context. Line 319 is still true and unchanged                                                                             |

The context `useQuery`, the area object and its timezone are untouched.

## Results

First version, all delays. Whole app in jest, real timers, a fixed delay for each request, 12 samples each after 3 discarded. Time from the start of rendering to the first card in ms, median (min to max). Both runs of each side are shown.

| Delay | Before                                         | After                              | Median saved |
| ----- | ---------------------------------------------- | ---------------------------------- | ------------ |
| 100   | 331 (321 to 346), 339 (323 to 349)             | 244 (235 to 249), 236 (227 to 248) | about 95     |
| 200   | 631 (624 to 649), 645 (625 to 654)             | 448 (428 to 450), 439 (425 to 450) | about 195    |
| 400   | 1,230 (1,223 to 1,251), 1,241 (1,224 to 1,255) | 846 (825 to 854), 837 (825 to 851) | about 394    |

After the review, 200 ms only, runs alternated: before 626 (622 to 646) and 649 (634 to 655), after 433 (428 to 439) and 428 (427 to 434).

Requests: 7 before and after, in the same order (areas, context, five sections), each once, with 5 cards. At 200 ms the context was sent after 216 ms, now after 12 ms; the sections after 424 ms, now after 225 ms.

The gain is one round trip, whatever the network. Not measured on a phone.

## Checks

- The tests for the new behavior failed before the change. After the review: the test of an areas failure at the moment of return failed on the first version and passes now.
- Faults on purpose, each caught in `reconnect.test.tsx`: not dropping before an attempt (3 tests fail), a limit of one hour (the 31-second case), a limit of 20 seconds (the 29-second case).
- `CI=true mise exec -- pnpm run check` on the final state: exit 0, 632 mobile tests. State without documents: `8c3cd6607e66db3039f66cb06b94b36a25cae83b`.
- PR #55 (`t3/no-renewal-when-the-app-was-only-covered`): `git merge-tree` reports no conflict. With both changes, the session, reconnect and interests-navigation tests pass (59).

## Not verified

A phone, emulator or simulator, and the real API.

## Rerun

The benchmark was a temporary copy of the setup of `reconnect.test.tsx` whose `fetch` waits a fixed time with the real `setTimeout`, taken before `renderRouter` turns fake timers on. It waits for the first "Open ..." label.
