# Spanish review

Verdict on 2026-12-30, second round: **Successful.** R1 is resolved, and nothing new is wrong.

Reviewed: branch `feat/spanish`, base `16129c4`, state `3be12458c58c8a2296c43c044cb9be0ae6635ee2`. The hash was calculated again and is the one that the full check passed on, so that check was not repeated.

## Second round

Since the first round only two files of the app changed, `app/(tabs)/_layout.tsx` and `EventDetailsScreen.tsx`, and one test was added.

- **R1, resolved.** D06 sets the narrowest width to 320. On `Medium_Phone` at that width, with the largest text, the coordinator found the four tab names whole and nothing cut off except the search hint, which is older than this change and the same in English.
- **Tab names.** Measured again with the Mac's system font: "Configuración" needs 69.4 of 70 at size 10. It fits with almost nothing to spare, and an iPhone 320 wide was not seen.
- **Buttons on the event page.** At a width of 320 each has 90 for its text while they are side by side. "Compartir" needs 77 at normal size and 87 at 1.15, the last size before they stand one above the other. Below each other there is room at every size.
- **English changes a little here.** With large text on a narrow screen, "Back" and "Share event" now also stand one above the other, and some titles and buttons have a largest size. With normal text English is as before. The PR says so.
- **T5** changed after the look at the device and was only calculated. It changes nothing at the sizes that were looked at, so this is enough.

Run: the Spanish, text, `spoken` and event page suites (39 tests passed), and lint on the three changed files.

## First round

Verdict on 2026-12-29, on state `877616580969bcddfe5764308b8360e9a6b3cf4b`: changes required, only for R1.

**R1: AC09 was not shown for narrow phones.** No document said which width is the narrowest. Both device runs were on phones about 400 wide, and at 320 the tab "Configuración" was cut off.

## Optional

- **O1: words broken inside at 375 wide**, by measuring the text with the iPhone's font at the limit of 1.6. The title "Configuración" needs 348 and has 327. "Restablecer" in the filters needs 139 and has about 125; on the iPhone 17 it fits with nothing to spare. Both can be read, so AC09 allows it. Now a limit in [implementation.md](implementation.md).
- **O2:** the lint rule does not follow a default that is given by another property (`label = size`). Rare enough to leave.

## What was checked in the first round

| Part                    | Result                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T4, `AssignmentPattern` | Correct. Tried with 13 forms: a word, a sentence, a choice, a template, a renamed property and a constant as default are each reported once per text; defaults from `t`, empty ones and other properties are not. `scripts/texts.test.mjs` passes and is part of the check |
| AC01                    | A separate search of all code outside `src/text` found only errors for developers and names in code. `ui/spoken` covers exactly the words that React Native 0.86.3 adds, compared with its source                                                                          |
| AC02                    | A separate comparison of every text of the base with `en.ts` found none lost; the few differences are sentences that were in parts. The last-known sentence on the event page has a new condition, but `parseSnapshot` allows no event for which it differs                |
| AC03, AC04, AC05        | Code and tests are right. Formats that calculate keep a fixed language                                                                                                                                                                                                     |
| AC06, AC07              | The code fits the results in `devices.md`. T2 is a documented limit                                                                                                                                                                                                        |
| AC08                    | The generated iPhone project has both languages and the Spanish sentence. The question itself was not seen in Spanish, which `devices.md` says                                                                                                                             |
| AC09                    | R1. By reading, nothing else is cut off at 360 or 375: other texts wrap, and no box around them has a fixed height                                                                                                                                                         |
| AC10                    | The type of `es.ts`, the tests and the lint rule do this                                                                                                                                                                                                                   |
| Wording                 | All lines of [texts.md](texts.md) are in the app as approved                                                                                                                                                                                                               |
| Backend                 | Only demo texts and their version change. No code or test expects the old titles. The integration run is the one in [implementation.md](implementation.md)                                                                                                                 |
| Scope and architecture  | No unrelated change and no secret in the diff. The new boundary (`domain` may use `text`) is in `architecture.md` and in the lint rule                                                                                                                                     |

Run: the four Spanish and text suites (15 tests passed) and `scripts/texts.test.mjs` (2 passed). No device was used.

## Delivery

- Commit: `343f9af`, pushed to `feat/spanish`.
- PR: https://github.com/EliothMonroy/mireqo/pull/68, open and not merged.
- Cleanup: open, by the coordinator. The branch and the worktree stay while the PR is open.
