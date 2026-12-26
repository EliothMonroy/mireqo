# Onboarding implementation

Base: `origin/main` at `d210443`. Branch `feat/onboarding`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/onboarding` (the authoritative copy, including these records). Nothing is committed. No subagents and no other worktrees.

## Changes

Paths are under `apps/mobile/src`.

| File                                                                | Change                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------- |
| `bootstrap/RootNavigator.tsx` (new)                                 | Root stack, launch decision, protected routes                 |
| `app/_layout.tsx`                                                   | Uses `RootNavigator`                                          |
| `app/onboarding/` (new)                                             | Stack with Welcome, area and interests routes                 |
| `bootstrap/OnboardingExperience.tsx` (new)                          | Area and interests steps                                      |
| `features/onboarding/WelcomeScreen.tsx` (new)                       | Welcome                                                       |
| `app/event.tsx`                                                     | Without history, Back goes to Welcome during onboarding       |
| `features/location/LocationSelector.tsx`, `bootstrap/AreaSheet.tsx` | Optional `title`, which also leaves out the picture           |
| `features/interests/InterestsScreen.tsx`                            | Optional `doneLabel` and `areaProblem`                        |
| `test/onboarding.test.tsx` (new)                                    | First, interrupted, returning, failed and event-link launches |

Also `architecture.md` and `changelog.md`. No dependency, native configuration or stored value was added.

## Launch decision

- `RootNavigator` draws nothing until the stored area read ends, successfully or not.
- The first successful read decides: no stored area means new. A failed read decides nothing, so the tabs and existing selector appear; a successful retry then decides.
- The decision is kept in a process-wide object until the interests button ends onboarding.
- `Stack.Protected` swaps the onboarding stack for the tabs, `/interests` and `/about`. `/event` is not protected.

## Decisions within scope

- The area step has no picture: the plan lists heading, areas and notice for it, and Welcome has just shown the same picture.
- `app/event.tsx` had to change: replacing to `/` while the tabs are protected does nothing.

## Checks

- `CI=true mise exec -- pnpm run check`: passed. Mobile 48 suites and 295 tests (19 new), backend 6, contracts 11, website 8, repository scripts 28. The `act(...)` console warnings come from existing list and search tests.
- State hash of that run: `c84aa3abba184afcd06603533d1763d7f1b75a86`.

## Changes after the tester's run

Made by the coordinator after independent testing and the first Android launch:

- `LocationSelector` with a `title` leaves out "WHERE SHALL WE GO?", which repeated the heading, and caps the heading at 1.6 times its size like the other two steps.
- `discovery-session` reports `hydrating` until the areas have loaded when an area is stored. Before, a returning person saw the area selector for a moment at every cold start. This was already so before onboarding, and AC09 does not allow it. One test was added.
- The Welcome sentence is capped at 2.5 times its size, like other labels. At the largest iPhone text size its last word was cut off: the sentence needed 514.22 points, pixel rounding left 514.0, and iOS drops a last line that does not fit. With the cap the whole sentence is laid out at all twelve iPhone text sizes.
- Full check on this state: passed. Mobile 48 suites and 299 tests, backend 6, contracts 11, website 8, repository scripts 28. State hash `447c86236d2ddf67c2a557fcf210b6fc4e8e0ba6`.

## Not verified by the implementer

Everything that needs a device. The coordinator's runs are in [review.md](review.md).

## Limits

- A screen recreated during onboarding starts again at Welcome, with the choices kept.
- The invalid-link message and button still name Discover during onboarding; the button leads to Welcome.
- `mireqo://onboarding/interests` opened by hand on a new phone can end onboarding without an area; the existing selector then appears.
