# Saved tick implementation

Implemented and verified on the host; ready for the tester. Base `06456ea`, branch `t3/10wh-fix-saved-one-second-tick`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-8ece1cfb-fb621ae39b4c3346`. Nothing is committed.

## Changes (under `apps/mobile/src`)

| File                                            | Change                                                                                                                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/formatters.ts` (new)                    | `reuse`: one Intl formatter for each time zone or currency. The contract allows one of each, so the cache has no bound                                                  |
| `domain/saved-event.ts`                         | Reused formatters; sort keys and the event's day kept with each snapshot; `temporalStateAt` and `temporalStatesHold`                                                    |
| `domain/event-format.ts`, `domain/reminders.ts` | Reused formatters only                                                                                                                                                  |
| `data/saved-context.tsx`                        | `useEventClock(events, active)`                                                                                                                                         |
| `features/saved/SavedScreen.tsx`                | `SectionList` with a memoized row                                                                                                                                       |
| `app/(tabs)/saved.tsx`                          | Passes the focus to the screen                                                                                                                                          |
| `features/event-details/EventDetailsScreen.tsx` | Gives the clock its event                                                                                                                                               |
| Tests                                           | New `saved-order.test.ts`, `SavedScreen.clock.test.tsx` and `test/saved-focus.test.tsx`; one case added to the reminder and Details tests. No existing test was changed |

`architecture.md` is updated. Files that a parallel fix may also touch: `domain/saved-event.ts` (startup-restore), `SavedScreen.tsx` (saved-refresh; its `refresh` function is unchanged) and `architecture.md`.

## Choices

- **A cheap tick, not a timer for the next boundary.** A timer would miss a changed phone clock. Each second, the tick compares the time with the nearest known ends and the nearest event days in each zone. It has no 2^31 ms limit and sets state only when an event changes state.
- **Behind another screen the clock stops, but store changes still reach Saved.** This costs one sort for each change.
- **What an iOS swipe back from Details can show.** Membership and snapshots are current: an event removed, saved or refreshed in Details is already right underneath. Only what follows from the time is old until Saved has focus, which is after the gesture: an event that ended while Details was open is still under Upcoming, or without its Past label. A test with the real tabs and stack covers this; the gesture itself was not run on iOS.
- **The list's sections have keys**, so that a group's cards stay mounted when the other group appears or disappears. The tester found this.
- **`localeCompare` stays**, so the order cannot differ. It is most of what is left of a sort.
- **Not changed:** Discover's cards still render twice for each save. `Calendar`, `search-filters` and `discovery-session` still build formatters; the last accounts for the 4 left in an idle minute.

## Results

Environments: **Hermes** is release Hermes on this Mac (macOS Intl, no React), interleaved. A formatter costs roughly 0.1 ms there against 0.49 ms on Android, so Android times will differ. **jest** is the real tabs, screens and stores on V8 with dev React and a mocked native layer, before and after in turns. Trust its counts more than its times. Load was 9 to 16 for the numbers shown, except the jest rows up to 100 saved (4 to 45) and the slowed-CPU rows (about 30 to 45).

**Date work, Hermes. Median (worst) in ms, before → after**

| Saved | n   | One-second tick             | First open              | Switch to Past          | Save toggle             | Reminder pass, on the day |
| ----- | --- | --------------------------- | ----------------------- | ----------------------- | ----------------------- | ------------------------- |
| 5     | 15  | 6.3 (11) → 0.01 (0.08)      | 5.8 (7.5) → 0.08 (0.15) | 2.4 (3.3) → 0.03 (0.05) | 5.5 (8.3) → 0.07 (0.08) | 2.0 (3.1) → 0.10 (0.19)   |
| 20    | 15  | 22 (25) → 0.01 (0.02)       | 24 (26) → 0.23 (0.43)   | 23 (29) → 0.15 (0.18)   | 27 (31) → 0.17 (0.43)   | 7.4 (9.9) → 0.40 (2.4)    |
| 100   | 15  | 163 (199) → 0.02 (0.02)     | 161 (175) → 1.3 (3.9)   | 170 (181) → 0.9 (1.5)   | 175 (292) → 0.9 (1.9)   | 41 (48) → 2.2 (3.0)       |
| 1,000 | 5   | 2,292 (2,377) → 0.02 (0.02) | 2,341 (2,378) → 17 (21) | 3,382 (3,434) → 15 (17) | 2,080 (2,121) → 12 (12) | 325 (332) → 21 (21)       |
| 5,000 | 1   | 30,435 → 0.2                | 15,838 → 101            | 23,413 → 99             | 15,099 → 83             | 2,022 → 134               |

"After" does the date work for the 10 cards the list mounts first; "before" does it for all, as the old screen did. A reminder pass for "1 day before" goes from 0.92 to 0.03 ms at 5, 21 to 0.85 at 100, 169 to 7.5 at 1,000 and 1,176 to 58 at 5,000. After the first use no case builds a formatter; before, a tick built 49, 240, 1,702, 23,440 and 141,400.

With `taskpolicy -b` the tick goes from 33 to 0.04 ms at 5, 1,056 to 0.03 at 100 and 7,122 to 0.03 at 1,000. The reminder pass on the day goes from 210 to 11 ms at 100 and 2,143 to 111 at 1,000.

**Real screens, jest. Median (worst) in ms, before → after**

| Saved | Tick on Saved           | First open          | Past, then Upcoming     | Return to Saved     | Save toggle with Discover |
| ----- | ----------------------- | ------------------- | ----------------------- | ------------------- | ------------------------- |
| 5     | 10 (47) → 0.1 (8)       | 51 (96) → 62 (216)  | 46 (189) → 44 (198)     | 20 (126) → 21 (158) | 62 (105) → 13 (91)        |
| 20    | 32 (80) → 0.0 (9)       | 39 (53) → 29 (91)   | 67 (142) → 74 (299)     | 40 (132) → 16 (103) | 70 (147) → 10 (95)        |
| 100   | 85 (279) → 0.2 (3)      | 157 (246) → 13 (75) | 218 (2,654) → 76 (256)  | 219 (457) → 12 (59) | 459 (864) → 21 (52)       |
| 1,000 | 849 (1,230) → 0.0 (0.0) | 966 → 52            | 3,322 (3,690) → 35 (35) | 945 (985) → 8 (12)  | 1,756 (1,793) → 18 (23)   |
| 5,000 | not run → 0.1           | not run → 76        | not run → 43            | not run → 16        | not run → 46              |

n: 45 up to 100 saved (first open 5), 3 at 1,000 (first open 1), 2 at 5,000 (first open 1).

| Count                                       | 5         | 20         | 100        | 1,000                             |
| ------------------------------------------- | --------- | ---------- | ---------- | --------------------------------- |
| Commits in an idle minute                   | 60 → 0    | 60 → 0     | 60 → 0     | not run; 1 → 0 for each tick      |
| Card renders in an idle minute              | 300 → 0   | 900 → 0    | 4,320 → 0  | not run; 546 → 0 for each tick    |
| Formatters built in an idle minute          | 2,824 → 4 | 13,624 → 4 | 94,084 → 4 | not run; 20,517 → 0 for each tick |
| Cards mounted in Upcoming                   | 5 → 5     | 15 → 9     | 72 → 9     | 546 → 9                           |
| Card renders for a save toggle, two commits | 30 → 20   | 50 → 20    | 164 → 20   | 1,112 → 20                        |

The 9 is the first batch: jest reports no layout, so a phone mounts more while scrolling.

**Where 10x starts.** The tick, and the idle cost on every tab: from 5 saved. Date work for opening, switching, saving and reminders: from 5 saved. The whole action in jest is less clear: opening and returning reach 10x from 100, saving from 100, Past/Upcoming only at 1,000. At 5 saved, opening, switching and returning do not get faster in jest. V8 builds formatters much faster than Android, so check this on the device.

**With a slowed CPU at 20 saved, corrected by the tester.** My few runs showed Past/Upcoming slower (167 → 307 ms, n=9); that was not reproduced: 205 → 150 ms (n=72). First open is 131 → 178 ms (n=8), not 125 → 371 (n=1), because jest loads React Native's list modules once at that moment. See [testing.md](testing.md).

## Checks

- `CI=true mise exec -- pnpm run check` after the tester's report: exit 0; mobile 57 suites, 399 tests. State: `25feeabdd6a22d14216512e618ae517a1d856db5`.
- On untouched `06456ea`, 11 of the new cases fail. The clock-jump case passes there, because the old clock handled jumps too. The case for section keys was added after the tester's report and failed before that fix. The measurements were made before it; it changes no date work.
- Order: 750 generated snapshots in five sets, in four time zones and with ties, sort exactly as with the released comparators. In the benchmark, the rows, labels and reminder plans were identical to `06456ea` at every size.
- `temporalStatesHold` was compared with the real states on both sides of generated boundaries, to the millisecond.
- The worktree bundles with `swap-bundle.sh` (exit 0). `device/saved-tick-old-native.apk` lacks the notification module, so do not measure with it.

## Not verified

- Anything on a phone, emulator or simulator, including frames, blank cells during fast scrolling, spacing, screen readers and the scroll position. Spacing was worked out from the old layout. The tests show only that the same scroll view stays mounted.
- iOS, and `localeCompare` cost on a phone (about 5 µs a call on Android), which sets the remaining sort time.
- `06456ea` in jest at 5,000: too slow to run.

## Rerun

Scripts and raw output are in `hunt/fix-saved-tick/`: `measure.sh`, `finish.sh`, `summary.py`, `*.jsonl` and `load.txt`. The numbers above come from `hermes-repeat`, `hermes-5000`, `hermes-slow`, `render-fast` (5 to 100), `render-1000-repeat`, `render-5000` and `render-slow`. `base/` there is an untouched copy of `06456ea` for comparisons; delete it afterwards.
