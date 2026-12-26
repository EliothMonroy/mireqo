# Onboarding independent verification (M02)

Verdict: **passed on the host**. No defect found that blocks handoff. Device behavior (AC03 gestures, AC09, AC10) is not verified and belongs to M03.

## Tested state

- Base `d210443`, branch `feat/onboarding`, worktree `.worktrees/onboarding`, uncommitted.
- The implementer's state `c84aa3abba184afcd06603533d1763d7f1b75a86` matched before any test change.
- Final state, with the added tests: `c6fc26916e12d0b27f3a7b16ca4870152125c79b`.
- `CI=true mise exec -- pnpm run check` on the final state: passed. Mobile 48 suites and 298 tests, backend 6, contracts 11, website 8, repository scripts 28. A first run failed on a type error in my own test edit, which I fixed. No application code was changed.

## Tests added (`apps/mobile/src/test/onboarding.test.tsx`)

- A second tap on Get Started or an area does not add the step twice.
- A warm event link on the interests step returns to that step with choices kept.
- The process-wide launch decision, used by the app, survives recreated screens. Earlier tests only injected their own.
- The "nothing is drawn before the read" check now also looks for the tab bar.

## Deliberate faults

One run of `onboarding.test.tsx` for each of ten faults; each file was restored after its run.

| Fault                                          | Result                                                                     |
| ---------------------------------------------- | -------------------------------------------------------------------------- |
| A failed read decides the launch               | Caught                                                                     |
| The decision is made again on every render     | Caught                                                                     |
| The kept decision is ignored on remount        | Caught                                                                     |
| The decision is not kept                       | Caught                                                                     |
| Each mount uses a new launch object            | Caught by an added test only                                               |
| Area step uses `push`                          | Caught by an added test only                                               |
| Event Back goes to `/` during onboarding       | Caught                                                                     |
| `/interests` is not protected                  | Caught                                                                     |
| Screens drawn before the read ends             | Survived, then caught after the tab bar check                              |
| Stack unmounted while a failed read is retried | Survived: the router keeps the route in this harness. Not proven by a test |

## Acceptance criteria

| ID   | Result       | Evidence and limits                                                                                                                                                       |
| ---- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Pass         | Router test of the three steps; no tab bar until Discover                                                                                                                 |
| AC02 | Pass         | Skip and Continue tests; the Art choice appears under Recommended For You                                                                                                 |
| AC03 | Pass on host | `router.back` between steps keeps choices, no history after finishing. Android Back and iOS swipe not run                                                                 |
| AC04 | Pass         | Stored area opens Discover without a write; no new stored value or migration in the diff                                                                                  |
| AC05 | Pass         | Unmount before and after the area choice, with a new launch object                                                                                                        |
| AC06 | Pass         | Failed area list then retry; Welcome needs no data. A slow list shows a spinner and Back works (temporary probe)                                                          |
| AC07 | Pass         | Failed read, repeated failed read, failed save (retry on steps 2 and 3 and on Discover), closed area. A failed read never led to onboarding or a write (temporary probes) |
| AC08 | Pass on host | Cold and invalid links, then Welcome. See the Android Back note below                                                                                                     |
| AC09 | Partly       | Host: nothing drawn before the read. Frames need recordings                                                                                                               |
| AC10 | Partly       | Header roles, checkbox and button roles and names, scroll views and 48-point minimum heights read in code. Layout needs devices                                           |
| AC11 | Pass         | Without the new optional props both screens render as before; the existing Settings, Discover and Search tests pass                                                       |

Wording matches the plan exactly. `architecture.md` and `changelog.md` match the code.

Temporary probes (deleted) also covered: double tap on Skip; warm `/`, `/interests`, `/about`, `/saved` and `/search` links during onboarding (ignored); a slow stored-area read (nothing drawn, then the event link opens); remount after finishing; and remount during onboarding with a failed read.

## Observations, none blocking

1. Low, not verified: the area heading has no `maxFontSizeMultiplier`, unlike the Welcome and interests headings (1.6). At the largest iOS text, "explore?" may break inside the word (`LocationSelector.tsx`).
2. Cosmetic: "WHERE SHALL WE GO?" sits under "Where do you want to explore?" and repeats it.
3. Only by a hand-typed link: on Welcome, `mireqo://onboarding/area` or `/interests` jumps to that step. `mireqo://onboarding` on a later step puts a second Welcome above it. Skip on a jumped-to interests step ends onboarding without an area and shows the selector.
4. An event link that started the app has no history, so Android system Back should leave the app; only the screen's Back button leads to Welcome. Check on Android.
5. The branch is one commit behind `origin/main` (`0f1bbf0`, changelog only). Delivery should expect a `changelog.md` merge.

## Not verified

No native build, simulator, emulator, Metro or backend run.

## Device checks recommended (M03)

- Recordings of first and returning launches, light and dark, both platforms.
- Android Back on each step and from a cold event link; iOS swipe back, and no swipe back after finishing.
- Rotation and a theme change during the interests step.
- Cold and warm event links during onboarding.
- Largest text and landscape on all three steps, especially the area heading.
- Screen reader order and headings.
- After a failed read, retry from the Settings area sheet with no stored area: the sheet must close cleanly (hard to force on a device).
