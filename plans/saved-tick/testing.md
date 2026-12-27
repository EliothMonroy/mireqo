# Saved tick testing

**Result: testing passed.** Base `06456ea`, worktree and branch as in `tasks.md`, uncommitted. Final state: `25feeabdd6a22d14216512e618ae517a1d856db5`. The comparisons and numbers below were made on `be54043645923f0db828f5da5e5cedf1434056d1`; since then the product code differs only in the two section keys. The screen comparison was repeated on the final state.

## Re-test of the section keys

- Undated cards stay mounted when the last dated event ends or is removed and when the first is saved. Dated cards stay mounted when the undated group appears or goes. Only a newly shown card is mounted.
- The heading appears only with undated events. Heading, card and footer margins are unchanged, and the same scroll view stays mounted throughout.
- Past is right with and without events.
- The random sessions, the large lists and the scrolled-down cases give the same results as before.
- Without focus, as during the iOS swipe back from Details, saved and removed events are current. Only time waits: an event that has ended stays under Upcoming until Saved has focus.

## Behaviour compared with the released code

Released and new modules ran side by side in a copy, with the device in Mexico City and Tokyo time.

- **Order, states, texts, prices, reminder plans, `startingSoon`:** equal for 60 generated sets of up to 150 events in nine zones, with ties, daylight-saving hours, equal local times, cancelled, postponed and undated events. Invalid zones, currencies and dates give the same error on repeated calls. The formatter cache has no limit; the contract allows one zone and one currency.
- **Saved screen:** 40 random sessions of 25 steps gave the same texts, roles, labels, hints, states, styles and order. Steps: waiting, clock jumps of up to 30 days either way, Past/Upcoming, removing, saving, enriching, failed writes and retry, focus, offline, opening. Loading, read failure, empty and refresh failure are equal too. Group heading margins were left out of the comparison because they replace the old gap.
- **List:** with a simulated layout, 20, 40 and 90 events all appear in the released order. With 100 events in a phone-sized window, 17 cards are mounted at the top, every event can be reached, and a removal or an end while scrolled down keeps the surrounding cards mounted.
- **Event Details:** same text through an end in 5 minutes, an end in 40 days, midnight, 40 days in the background and a clock set back.
- **Background:** Saved mounted or changed in the background runs no timer, is right on return, and then has one timer.

## Faults

Ten deliberate breaks in a copy: eight were caught. Removing the "~~" marker changes nothing, because "~~" and no suffix both sort before "T". Removing `events` from the clock's dependencies was missed, so "an event saved or changed while Saved is shown still leaves on time" was added; it catches it.

## Numbers

**Hermes on this Mac, date work, median ms** (n = 15; 5 at 1,000), rebuilt from the worktree:

| Saved | Tick          | First open | Past       | Save       | Reminders, on the day |
| ----- | ------------- | ---------- | ---------- | ---------- | --------------------- |
| 5     | 4.6 → 0.007   | 5.0 → 0.08 | 2.7 → 0.03 | 5.8 → 0.07 | 2.0 → 0.11            |
| 20    | 24 → 0.012    | 27 → 0.26  | 22 → 0.15  | 26 → 0.17  | 7.5 → 0.39            |
| 100   | 170 → 0.017   | 171 → 1.2  | 172 → 0.9  | 173 → 0.9  | 41 → 2.2              |
| 1,000 | 2,453 → 0.018 | 2,541 → 16 | 3,542 → 17 | 2,686 → 13 | 401 → 24              |

This confirms 10x from 5 saved for the date work. It is not the time a person waits: "after" formats 10 cards, "before" all of them, and rendering is left out. 5,000 saved was not repeated.

**The slowdown reported at 20 saved with a slowed CPU** (`taskpolicy -b`, jest, V8):

- Past/Upcoming: not reproduced. 205 → 150 ms (8 rounds, 72 runs each).
- First open: small and real in jest. 131 → 178 ms (8 rounds); 142 → 169 ms in a second set of 10. With React Native's list modules loaded beforehand it is 121 ms, so the cause is their one-time loading, about 70 ms in jest. Release Hermes loads precompiled code, so expect much less; not measured.
- No double rendering: 9 cards, then 6, each rendered once.

**Both screens in one process, median ms.** "First cards / all cards" for the new screen:

| Case                                      | Released open | New open  | Released Upcoming | New Upcoming |
| ----------------------------------------- | ------------- | --------- | ----------------- | ------------ |
| 5, normal (n = 40)                        | 4.3           | 3.5 / 4.3 | 4.0               | 2.9 / 4.0    |
| 20, normal (n = 40)                       | 14            | 4.3 / 10  | 13                | 5.4 / 11     |
| 20, slowed (n = 25)                       | 73            | 39 / 71   | 72                | 39 / 69      |
| 5, each formatter costs 0.49 ms (n = 10)  | 32            | 6.1 / 6.9 | 32                | 5.6 / 6.7    |
| 20, each formatter costs 0.49 ms (n = 10) | 139           | 9.9 / 18  | 145               | 9.9 / 17     |

"All cards" adds the two medians. The last two rows model Android's formatter cost; they are not Android measurements. There, opening at 20 is about 14x faster to the first cards and 8x to all of them. On plain V8 it is not 10x at 5 or 20.

## Checks

The implementer's `CI=true mise exec -- pnpm run check` on the final state: exit 0; mobile 57 suites, 399 tests. The hash was the same at the re-test, so it was not repeated. The Saved and focus tests were run again: 22 passed.

## Not verified

- Any phone, emulator or simulator: real scroll position, blank cells, spacing, large text, TalkBack and VoiceOver.
- The iOS swipe back itself; the behaviour without focus was tested in jest.

Scripts and raw results are in `hunt/test-saved-tick/`.
