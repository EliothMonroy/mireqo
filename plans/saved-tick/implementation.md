# Saved tick implementation

Branch `t3/10wh-fix-saved-one-second-tick` with `main` at `abcf721` merged in. The virtualized list that was first part of this work is now a separate change, `saved-list`, on top of this one. [testing.md](testing.md) and [review.md](review.md) describe this smaller version.

## Changes (under `apps/mobile/src`)

| File                                            | Change                                                                                                                                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/formatters.ts` (new)                    | `reuse`: one Intl formatter for each time zone or currency. The contract allows one of each, so the cache has no bound                                                 |
| `domain/saved-event.ts`                         | Reused formatters; sort keys and the event's day kept with each snapshot; `temporalStateAt` and `temporalStatesHold`                                                   |
| `domain/event-format.ts`, `domain/reminders.ts` | Reused formatters only                                                                                                                                                 |
| `data/saved-context.tsx`                        | `useEventClock(events, active)`                                                                                                                                        |
| `features/saved/SavedScreen.tsx`                | Uses that clock and keeps the sorted events until the store changes. The scroll view and everything in it are as on `main`                                             |
| `app/(tabs)/saved.tsx`                          | Tells the screen whether Saved is the selected tab                                                                                                                     |
| `features/event-details/EventDetailsScreen.tsx` | Gives the clock its event                                                                                                                                              |
| Tests                                           | New `saved-order.test.ts`, `SavedScreen.clock.test.tsx`, `test/saved-focus.test.tsx`; a case added to the reminder and the Details tests. No existing test was changed |

`architecture.md` and `changelog.md` are updated.

## Choices

- **A cheap comparison each second, not a timer for the next boundary.** A timer would miss a changed phone clock. The comparison looks at the nearest known ends and event days. It has no 2^31 ms limit and sets state only when an event changes state.
- **The clock goes on behind an event opened from Saved,** so Saved is already right when an iOS swipe uncovers it. Behind other tabs, also with an event open there, and in the background, nothing runs. It catches up before the next paint.
- **Opening Saved draws each card once.** The navigator reports the selected tab one render after the focus, so the route reads both. With the selected tab alone, every card was drawn twice on opening and on return. The split showed this, because a list hid most of it.
- **`localeCompare` stays,** so the order cannot differ. It is most of what is left of a sort.
- **A change still draws every card:** saving, removing, an event that ends, and Past/Upcoming. `saved-list` addresses that.
- **Leaving Saved for another tab draws the cards once more than `main`,** because the clock is told to stop. `main` drew them every second.
- **Not changed:** `discovery-session` still builds the 4 formatters that are left in an idle minute.

## Results

Before is `main` at `abcf721`; both sides draw every card. Runs alternated on a Mac, load 3 to 11. These are not phone times: building a formatter takes about 0.1 ms here and 0.3 to 0.5 ms on Android.

**Date work, release Hermes, without React.** Median (worst) in ms, n = 15, 5 at 1,000; first of two similar runs up to 100:

| Saved | Each second                 | First open              | Switch to Past            | An event ends             | Save or remove          | Reminders, on the day  |
| ----- | --------------------------- | ----------------------- | ------------------------- | ------------------------- | ----------------------- | ---------------------- |
| 5     | 3.9 (4.3) → 0.004 (0.008)   | 3.8 (5.8) → 0.05 (0.06) | 2.0 (2.0) → 0.01 (0.01)   | 3.9 (4.8) → 0.03 (0.04)   | 4.6 (5.8) → 0.05 (0.05) | 1.6 (1.7) → 0.09 (0.1) |
| 20    | 18 (22) → 0.005 (0.007)     | 19 (21) → 0.19 (0.22)   | 17 (19) → 0.05 (0.06)     | 19 (21) → 0.07 (0.10)     | 21 (25) → 0.15 (0.18)   | 6.2 (7.9) → 0.35 (1.3) |
| 100   | 134 (139) → 0.01 (0.02)     | 134 (136) → 1.2 (3.5)   | 139 (141) → 0.27 (0.28)   | 134 (137) → 0.25 (0.28)   | 138 (144) → 0.9 (0.9)   | 32 (33) → 1.9 (2.7)    |
| 1,000 | 1,892 (1,917) → 0.02 (0.02) | 1,882 (1,907) → 15 (18) | 2,781 (2,830) → 5.5 (8.4) | 1,892 (1,913) → 1.8 (4.5) | 2,020 (2,066) → 12 (13) | 328 (333) → 21 (22)    |

Planning reminders for "1 day before": 0.82 → 0.02 at 5, 3.3 → 0.11 at 20, 16 → 0.66 at 100 and 166 → 9.8 at 1,000. After the first use, no case builds a formatter.

**Real tabs and screens, jest** (V8, development React, no native views). Median (worst) in ms, n = 36, first open 4:

| Saved | Each second     | First open          | Return to Saved       | Past, then Upcoming | An event ends         | Save, with Discover |
| ----- | --------------- | ------------------- | --------------------- | ------------------- | --------------------- | ------------------- |
| 5     | 4.3 (8.1) → 0.0 | 17 (18) → 16 (17)   | 5.5 (8.1) → 4.8 (6.0) | 14 (18) → 12 (17)   | 2.5 (7.9) → 1.8 (5.0) | 15 (20) → 4.1 (10)  |
| 20    | 8.1 (12) → 0.0  | 13 (13) → 7.6 (7.9) | 11 (22) → 6.2 (12)    | 27 (32) → 25 (28)   | 11 (17) → 2.8 (9.2)   | 35 (49) → 7.2 (17)  |
| 100   | 53 (82) → 0.0   | 54 (57) → 18 (19)   | 53 (95) → 16 (68)     | 119 (163) → 38 (42) | 51 (91) → 12 (45)     | 106 (173) → 26 (32) |

| In an idle minute | 5         | 20         | 100        |
| ----------------- | --------- | ---------- | ---------- |
| Screen updates    | 60 → 0    | 60 → 0     | 60 → 0     |
| Cards drawn       | 300 → 0   | 900 → 0    | 4,320 → 0  |
| Formatters built  | 2,824 → 4 | 13,624 → 4 | 94,084 → 4 |

The bench's events include past ones, so 100 saved shows 72 cards in Upcoming. Cards drawn on opening, returning, saving and ending are the same as on `main`.

**Where 10x is reached by this change alone:** the work each second, on Saved and behind other tabs, and all repeated date and reminder work, from 5 saved events. The first use after a launch also builds the formatters: there it is reached from 20 saved for opening Saved and from 100 for planning reminders (measured in `testing.md`). Whole actions that draw cards do not reach it: in jest they are up to about 5 times faster, and 1 to 1.5 times at 5 saved apart from saving. Android's slower formatters should make the gain larger there; this change alone was not measured on a device.

Not repeated for this change alone: 5,000 saved and a slowed CPU. With the list included, the comparison each second took 0.2 ms at 5,000 and 0.04 ms at 5 with a slowed CPU; that code is the same.

## Checks

- `CI=true mise exec -- pnpm run check` on this change, and again with `saved-list` on top: exit 0 both times; mobile 432 and 439 tests. State without documents: `51be2961137abd4a2d18aa2e0d7a7209f287538f`, and `11977284fc69d4e5d6c1ca5a2c94c9f4170b0618` with the list. The tester then added one test and ran the full check again on `6e327908866e7750b8193fe96b2d1ba968d237f3`: 433 mobile tests.
- "An idle minute renders nothing and builds no formatter" fails on `main`. The double drawing is caught by "opening Saved for the first time from another tab draws each card once", which the tester added. The test that was here before starts on Saved and does not catch it.
- Order: 750 generated snapshots in five sets, in four time zones and with ties, sort exactly as with the released comparators. In the benchmark, rows, labels and reminder plans equal `main` at every size.
- `temporalStatesHold` was compared with the real states on both sides of generated boundaries, to the millisecond.

## Not verified

This change alone on a phone, emulator or simulator, including the iOS swipe itself. The Android and iOS sessions used the build with the list.

## Rerun

In `hunt/fix-saved-tick/`: `measure1.sh`, `hermes1.sh`, `render1.sh`, `part1-*.jsonl`. They need a built copy of `abcf721` in `main/`, which was deleted.
