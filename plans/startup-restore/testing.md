# Startup restore testing

**Result: testing passed.** This is not the final approval; that belongs to the reviewer.

Base `06456ea`, branch `t3/10wh-fix-saved-events-block-startup`, uncommitted working tree. Product code tested: the implementer's state `8d16a2139ba16cffac14c86fc6cf08acb9bf9d01`. With the tests added after it: `42974fd90aa01a97553ccb1b6fbf32642bf02594`. No product code was changed by the tester.

## Event opened before Saved is ready

A screen can now open before saved events are restored. Behavior confirmed with `startup-event-link.test.tsx` (real providers, navigator, stores and SQLite adapters over a fake database; its first two tests are unchanged from the first test round, and also pass with the launch order of `main`), `saved-early-details.test.ts` and the event screen tests:

- **Early details of a saved event** are stored once Saved is ready. Of several, in any order, only the newest is written, once. They never replace newer stored details.
- **An event that is not saved** is neither added nor kept for later. Its screen shows the details at once. Without a connection it is loading until saved events are known, then shows the error; no endless loading.
- **A corrupt row** still fails the restore although its details arrived. Nothing is written until a retry succeeds, and then the newest details once.
- **A removal right after the restore**, or at the very moment of ready, wins in memory and on disk.
- **Saved cannot be restored and the network fails:** the event screen shows both errors and no placeholder.
- **Closing the app during the restore** causes no error, and the details are still stored.
- Held details are cleared once applied. If Saved can never be restored they stay in memory, one for each event opened, until the app closes.
- If the database never answers at all, and the network fails too, the event screen stays loading. On `main` no screen opened in that case. Back works; found by reading, not run.

Two more faults were injected and caught: held details never cleared, and the last answer winning over the newest.

## Verified

- **Contracts:** 277,762 valid and mutated inputs through `parseEventsResponse`, `parseEventDetailsResponse` (source and the built `dist` that the backend uses) and `parseSnapshot`, `main` against the branch: 0 different verdicts; 21,459 accepted. The two API parsers also give the same messages. `parseSnapshot` can fail with another internal message, which no one sees. The discovery and search parsers are unchanged and call `parseEventsResponse`.
- **Restore races** (`saved-restore-edges.test.ts`, 7 tests): retry and a second hydrate join the running one, with one read and one publication; a failing last row leaves no timer and a retry recovers; stopped timers leave the state unread, and it ends when they run again; details for an event that is not saved add nothing.
- **Reminders:** nothing is read, scheduled or cancelled until every row is restored, also when the app is reopened in between; a failed restore cancels nothing.
- **Background:** by reading `JavaTimerManager.kt` of React Native 0.86.3, the timer stays queued on pause and the frame callback is posted again on resume. Not run on a device.
- **Preference setup** (`preference-setup-edges.test.ts`, 2 tests): a new phone migrates once; two stores that fail at once recover separately; a choice made before setup ends is stored after it. The host edge cases with real SQLite (new phone, failed open, corrupt row) gave the results in `implementation.md`.
- **First screen:** only the existing "Loading saved state…" is new at launch. Cards also need an API answer first, so with a handful saved it should not be seen.
- **Fault injection, first round:** 6 faults. Caught: ready after the first slice, hydrate not joined, no yield, failed setup counted as done, details without the semantic rules. `Promise.all` in place of `allSettled` was not caught and is equivalent, since these hydrates never reject. The code was restored and its hash confirmed.

## Measurements

The bundles were rebuilt from source and are identical to the implementer's. They run the real stores, adapters and Expo SQLite JS on release Hermes, in the same hydrate order as each version of `AppProviders`, and end with the same area and number of entries. 15 launches for each case, interleaved. **The load was 40 to 52 on 14 cores**, so clock times are inflated and noisy; CPU times and counts are more reliable. Milliseconds, median (lowest).

| Snapshots | Saved | Area known: before → after (Android timers) | Ratio | Longest block, CPU: before → after | Saved ready: before → after, Android timers |
| --------- | ----- | ------------------------------------------- | ----- | ---------------------------------- | ------------------------------------------- |
| details   | 5     | 9.7 (4.5) → 6.3 (3.0)                       | 1.5x  | 1.6 → 0.9                          | 9.6 (4.4) → 9.7 (5.7)                       |
| details   | 50    | 64 (27) → 7.3 (3.0)                         | 9x    | 16.5 → 5.0                         | 64 (27) → 52 (25)                           |
| details   | 100   | 89 (55) → 4.0 (2.4)                         | 22x   | 33.5 → 5.9                         | 88 (54) → 112 (27)                          |
| details   | 1,000 | 1,907 (522) → 5.7 (3.3)                     | >100x | 319 → 7.1                          | 1,906 (522) → 1,648 (646)                   |
| summary   | 5     | 6.6 (4.2) → 3.5 (2.5)                       | 1.9x  | 0.5 → 0.6                          | 6.4 (4.1) → 5.5 (3.5)                       |
| summary   | 100   | 30 (18) → 6.6 (2.9)                         | 5x    | 11.5 → 5.6                         | 30 (17) → 58 (19)                           |
| summary   | 200   | 45 (24) → 4.1 (2.8)                         | 11x   | 18.4 → 7.0                         | 45 (23) → 99 (38)                           |
| summary   | 1,000 | 320 (154) → 4.3 (2.1)                       | 74x   | 92 → 7.0                           | 319 (154) → 934 (396)                       |

- **Confirmed:** time until the area is known, 10x from about 50 to 100 saved with details and about 200 for summaries. Native calls until then 72 → 19; whole launch 86 → 50 calls, 6 → 2 transactions, 8 → 4 connections. Longest block about 7 to 8 ms of CPU at every size, slowed CPU included.
- **Longest block:** by CPU time 45x at 1,000 with details here (the implementer measured 27x on a calmer host), about 6x at 100.
- **Weaker than stated:** Saved ready with Android timers. "Up to 2.1x slower" holds on a calm host. Under this load it was 2.9x at 1,000 summaries, because each slice does less work and still waits for a frame.
- **How large it is, for summaries with Android timers:** at 5 no added wait was seen (it does not yield); at 100 between 0 and about 28 ms; at 1,000 about 64 ms in the implementer's calmer run and about 610 ms here. It does not matter at a handful saved. At 1,000 it is visible as disabled Save buttons.
- **Today, with a handful saved, the gain is about 2x, or 2 to 4 ms**, not 10x. No gain for the first card was measured.
- With reminders on, `planReminders` still blocks after Saved is ready (about 370 ms of CPU at 1,000), before and after alike. Outside this plan.

## Checks

- `pnpm run check` through the heavy lock on state `42974fd90aa01a97553ccb1b6fbf32642bf02594`: exit 0, 62 mobile suites with 415 tests, contracts 12, backend 6, website 8, scripts 28.
- Measurements were taken before the details were held. That change adds one empty loop at the end of a restore, so they were not repeated.
- Not verified: any phone or emulator, the native bridge, React rendering between slices, the database integration tests.

Scripts and raw results: `hunt/fix-startup-restore/tester/` (`verdict.mjs`, `mine.sh`, `edges.sh`, `results/`). No process is left running.
