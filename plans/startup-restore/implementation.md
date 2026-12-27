# Startup restore implementation

Implemented; the host checks pass. Base `06456ea`, branch `t3/10wh-fix-saved-events-block-startup`, worktree as in [tasks.md](tasks.md). Nothing is committed.

## Changes

| File                                                                                                                              | Change                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/mobile/src/bootstrap/AppProviders.tsx`                                                                                      | Reads the preferences first (appearance, area, then the rest) and saved events after they have settled                                                             |
| `apps/mobile/src/data/preference-sqlite.ts`                                                                                       | Stores that load together share the first setup that succeeds. After a failure the next store still tries, as before; a later call, such as a retry, runs it again |
| `apps/mobile/src/data/saved-store.ts` (`hydrate`, `enrich`)                                                                       | Yields with `setTimeout(0)` after each 8 ms of work                                                                                                                |
| `apps/mobile/src/domain/saved-event.ts` (`parseSnapshot`)                                                                         | Uses the details contract or the summary contract, not both                                                                                                        |
| `packages/contracts/src/catalog.ts`, `event-details.ts`                                                                           | The rules outside the schema are now `checkEventSemantics`, so a details response is not checked twice against overlapping schemas. The backend uses this too      |
| `architecture.md`                                                                                                                 | Launch order, shared setup, sliced restore                                                                                                                         |
| Tests: `saved-restore`, `preference-sqlite`, `saved-event-parse`, `startup-restore`, and one more case in `event-details.test.ts` | They count schema reads, setups, read order and rows for each turn; none depends on real time                                                                      |

No validator is generated: slices reach the goal without that maintenance cost. One check alone gives about 2x with details and nothing for a summary.

## Measurements

Release Hermes 250829098.0.17 with the real SQLite JS on a Mac, one process for each launch, before and after interleaved, varied dates. 11 launches for each case, load average 23 to 29. Milliseconds, median / worst. In brackets, the CPU time of the longest block, which leaves out waiting for a busy host. SQLite's own time, and the conversion of its rows to JS, is left out of the blocks (about 30 ms in total at 5,000). "iOS" and "Android" are only the timer behaviour: React Native answers `setTimeout(0)` at once on iOS and on the next frame on Android. The "after" columns without a name use the Android one.

| Snapshots | Saved | Area known: before | after      | Longest JS block: before | after             | Saved ready: before | after, iOS  | after, Android |
| --------- | ----- | ------------------ | ---------- | ------------------------ | ----------------- | ------------------- | ----------- | -------------- |
| details   | 0     | 4.2 / 6.4          | 2.7 / 11.2 | 0.1 / 0.1 (0.1)          | 0.1 / 0.2 (0.1)   | 4.1 / 6.2           | 3.7 / 12.4  | 3.4 / 12.0     |
| details   | 5     | 6.1 / 9.1          | 2.6 / 6.6  | 1.3 / 1.6 (1.3)          | 0.7 / 0.8 (0.7)   | 5.9 / 9.0           | 4.1 / 6.7   | 3.9 / 8.6      |
| details   | 100   | 28.9 / 32.6        | 3.2 / 6.1  | 22.5 / 26.1 (22.0)       | 8.1 / 8.3 (8.0)   | 28.6 / 32.4         | 16.0 / 28.0 | 27.6 / 32.2    |
| details   | 1,000 | 236 / 283          | 3.6 / 6.8  | 227 / 274 (219)          | 8.2 / 19.5 (8.1)  | 236 / 283           | 112 / 189   | 236 / 353      |
| details   | 5,000 | 1,348 / 2,045      | 3.0 / 4.3  | 1,318 / 2,004 (1,142)    | 11.6 / 22.4 (8.1) | 1,348 / 2,044       | 593 / 827   | 1,250 / 1,519  |
| summary   | 0     | 3.3 / 3.9          | 2.0 / 2.5  | 0.1 / 0.1 (0.1)          | 0.1 / 0.1 (0.1)   | 3.3 / 3.8           | 2.6 / 3.4   | 2.6 / 3.0      |
| summary   | 5     | 3.8 / 4.6          | 2.2 / 3.1  | 0.4 / 0.5 (0.4)          | 0.4 / 0.6 (0.4)   | 3.7 / 4.5           | 3.3 / 5.9   | 3.5 / 4.2      |
| summary   | 100   | 8.8 / 9.9          | 1.9 / 2.8  | 5.7 / 6.1 (5.7)          | 5.9 / 6.3 (5.9)   | 8.7 / 9.8           | 8.5 / 8.9   | 8.6 / 9.6      |
| summary   | 1,000 | 67 / 71            | 2.3 / 3.1  | 61 / 65 (60)             | 8.1 / 8.4 (8.1)   | 67 / 71             | 68 / 77     | 131 / 148      |
| summary   | 5,000 | 402 / 430          | 3.2 / 4.6  | 375 / 403 (365)          | 9.6 / 15.6 (8.1)  | 402 / 430           | 419 / 499   | 842 / 999      |

Slowed CPU (`taskpolicy -b`, 5 launches, load 17 to 23):

| Snapshots | Saved | Area known: before | after      | Longest JS block: before | after             | Saved ready: before | after, iOS    | after, Android |
| --------- | ----- | ------------------ | ---------- | ------------------------ | ----------------- | ------------------- | ------------- | -------------- |
| details   | 0     | 16 / 50            | 15 / 43    | 0.9 / 3.7 (0.2)          | 3.1 / 7.6 (0.2)   | 15 / 47             | 15 / 31       | 29 / 80        |
| details   | 5     | 29 / 104           | 13 / 112   | 12.9 / 54 (3.5)          | 7.0 / 11.4 (1.9)  | 29 / 103            | 24 / 41       | 34 / 144       |
| details   | 100   | 151 / 237          | 5.2 / 9.6  | 110 / 182 (55)           | 10.1 / 14.5 (6.0) | 151 / 237           | 52 / 159      | 95 / 160       |
| details   | 1,000 | 1,098 / 2,303      | 4.9 / 8.7  | 1,068 / 2,260 (533)      | 11.1 / 35.6 (7.0) | 1,098 / 2,303       | 617 / 1,089   | 1,108 / 1,665  |
| details   | 5,000 | 4,516 / 5,364      | 5.6 / 8.3  | 4,411 / 5,271 (2,652)    | 26.4 / 151 (7.0)  | 4,516 / 5,363       | 2,100 / 2,231 | 5,185 / 6,983  |
| summary   | 0     | 7.5 / 11.4         | 4.1 / 7.4  | 0.2 / 1.5 (0.1)          | 0.3 / 0.7 (0.1)   | 7.4 / 11.2          | 5.6 / 11.7    | 6.1 / 8.4      |
| summary   | 5     | 8.9 / 9.7          | 4.3 / 7.1  | 0.9 / 1.5 (0.9)          | 1.4 / 1.6 (1.1)   | 8.7 / 9.6           | 6.9 / 14.1    | 7.8 / 10.2     |
| summary   | 100   | 34 / 46            | 4.9 / 6.3  | 23 / 33 (17)             | 8.4 / 10.2 (6.7)  | 33 / 45             | 30 / 48       | 56 / 61        |
| summary   | 1,000 | 256 / 368          | 5.6 / 8.6  | 237 / 345 (163)          | 9.4 / 16.6 (6.8)  | 256 / 367           | 270 / 411     | 557 / 622      |
| summary   | 5,000 | 1,620 / 1,972      | 4.6 / 17.1 | 1,546 / 1,907 (827)      | 37 / 54 (7.1)     | 1,619 / 1,972       | 1,482 / 1,701 | 3,328 / 4,344  |

Native calls until the area is known: 72 → 19. Whole launch: 86 → 50 calls, 8 → 4 connections, 6 → 2 transactions.

### Repeat

All cases were measured again at 18:41 to 18:58 (`results/mac-quiet`, `slow-quiet`, `edges-quiet`). Despite those names the host was busy again: the one-minute load was 25 at the start, 34 at 18:50 and 230 at 18:53. Only the first cases, up to 1,000 with details, have a small spread, so these are the best numbers available (11 launches, median / worst, ms):

| Saved, with details | Area known: before → after | Ratio | Longest JS block: before → after | Ratio | Saved ready, before → after iOS / Android timers |
| ------------------- | -------------------------- | ----- | -------------------------------- | ----- | ------------------------------------------------ |
| 5                   | 5.2 / 6.5 → 2.7 / 6.4      | 1.9x  | 1.3 / 2.3 → 0.9 / 2.6            | 1.5x  | 5.0 → 4.4 / 4.5                                  |
| 100                 | 28.5 / 30.9 → 2.4 / 4.0    | 12x   | 24.5 / 26.5 → 8.1 / 8.1          | 3x    | 28 → 16 / 26                                     |
| 1,000               | 228 / 251 → 2.4 / 3.8      | 93x   | 219 / 242 → 8.2 / 8.6            | 27x   | 228 → 114 / 220                                  |

In every run of both series, slowed CPU included, the longest block after the change took at most 9.1 ms of CPU time. By the clock it was longer when the host was overloaded (medians up to 124 ms in the repeat).

### Which measure reaches 10x

- **Time until the area is known: yes**, from about 50 to 100 saved with details and about 200 for summaries (the tester's extra sizes: 9x at 50 and 22x at 100 with details; 5x at 100 and 11x at 200 for summaries). With a handful saved it is about 2x, 2 to 4 ms.
- **Longest JS block while restoring: yes at 1,000 with details** (27x here, 45x in the tester's run), not at 100 (3x here, about 6x there). For summaries by CPU time: 1x to 2x at 100, 7.5x to 13x at 1,000, about 45x at 5,000. The limit is fixed at 8 ms, so the ratio grows only with the number saved.
- **Time until Saved is ready: no.** At best about 2x. With Android's timers it is about equal with details and slower for summaries, because every slice waits for a frame: nothing added at 5 saved, 0 to about 28 ms at 100, and at 1,000 about 64 ms on the calmer host (2.1x) but about 610 ms (2.9x) in the tester's run at a load of 40 to 52.
- **Whole launch until the first card: no gain shown.** On the Android emulator (`hunt/device/REPORT.md`) restoring takes 265 ms at 1,000 saved against 12 ms at 5, but the first card appears after about 1.5 s either way and the difference is lost in noise. The host's milliseconds are not phone milliseconds, and this change has not run on a device.

- On the slowed CPU some blocks took more than 16 ms by the clock, at 5,000 usually. Their CPU time stayed near 7 ms: the host had paused the thread.

## Bad conditions (5 launches each, before → after)

| Condition                              | Result                                                                                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| One corrupt row among 1,000            | Same error, nothing restored. Block 168 → 8.4 ms, area 179 → 3.9 ms                                                                            |
| New phone, empty database              | Migrates; no area and no error. Area 11.9 → 5.0 ms, 95 → 59 calls                                                                              |
| First database open fails, 1,000 saved | Area and saved events are still restored in the same launch. Area 370 → 3.4 ms                                                                 |
| Every open fails, then a retry         | Tests: the existing recovery message, saved events still restored, retry works                                                                 |
| Tap on Save while restoring            | Test: ignored and never written; a tap after restoring is. The button is disabled and reads `Loading saved state…`, which is existing behavior |

The old and new `parseSnapshot` gave the same verdict on 25,659 valid and mutated snapshots (dates, URLs, time zones, missing and extra fields, pairs of mutations): 2,300 accepted, 23,359 rejected.

## Defects D1 and D2 of the tester

Before this work no screen opened until saved events were restored. Now one can, so every user of the saved store was checked for the time before it is ready:

| User                                     | While Saved is not ready                                                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useEventDetails` → `enrich`             | **D1:** dropped the details. Now they are held, the newest for each event, and applied by the usual `enrich` rules once it is ready; also after a failed restore and its retry  |
| `EventDetailsScreen`                     | **D2:** showed a failed request as "could not be loaded". Now it is loading while a saved copy may still turn up; if Saved cannot be restored, the same error appears as before |
| `useEventCard` (Discover, lists, Search) | Correct: Save is disabled and `toggle` does nothing                                                                                                                             |
| `SavedScreen`                            | Correct: loading, not empty; pull to refresh does nothing; no reminder offer. A test was added                                                                                  |
| `data/reminders`                         | Correct: schedules, cancels and refreshes nothing. A test was added that held details move the reminder                                                                         |
| `data/saved-refresh`                     | Correct: only called once ready, and skips events without an entry                                                                                                              |
| Reminder tap                             | Opens the event screen, so D1 and D2 apply to it and are fixed there                                                                                                            |

`revision` is 0 for every event until the store is ready, because `toggle` does nothing before. No person's choice can therefore fall between a request and its held answer. Nothing is written before ready. `EventDetailsScreen.tsx` changes by three lines and a comment.

The measurements above were taken before this fix, which adds no work to a launch without early details.

## Limits and risks

- **With reminders on, a freeze of the same size remains just after Saved is ready.** `planReminders` formats every event in one block: about 300 ms of CPU at 1,000 saved, 35 at 100, before and after alike. It is outside this plan, and needs its own fix in `domain/reminders`.
- **Saved can be ready later on Android** for summary-only snapshots, by the amounts above. Meanwhile Save buttons are disabled. Before, no screen was drawn in that time.
- On Android the restore pauses while the app is in the background, as timers do there.
- Not measured: a phone or emulator, the native bridge, React rendering between slices, and the conversion of SQLite rows on the JS thread.

## Checks

- Before the fix, 6 of the 12 new mobile tests and the new contract test failed; the others guard behavior that had to stay.
  - `pnpm run check` through the heavy lock, after the fix of D1 and D2: exit 0, 61 mobile suites with 405 tests, contracts 12, backend 6, website 8, scripts 28.
- State covered: `8d16a2139ba16cffac14c86fc6cf08acb9bf9d01`.
- Without that fix, 7 tests fail: the tester's two, and five of the new ones.

- No integration run, device or database VM was used. No process is left running.

Scripts and raw results are in `hunt/fix-startup-restore/`: `W=<worktree> zsh build.sh`, `measure.sh`, `edges.sh`, `table.py`, and `verdict/` for the comparison of verdicts.
