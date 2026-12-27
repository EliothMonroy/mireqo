# Saved tick testing

**Result: testing passed.** This describes the smaller version, without the virtualized list. Base `abcf721`, branch and worktree as in `tasks.md`, uncommitted. Product code as in state `51be2961137abd4a2d18aa2e0d7a7209f287538f`. I added one test, which makes the state `6e327908866e7750b8193fe96b2d1ba968d237f3`.

## Compared with main

The same scripted sessions ran on `main` and on this version, with the real tabs, Saved and Event Details, under jest.

- **Sessions:** 400 of 30 steps, in light and dark, with the phone in Tokyo, New York and Auckland. Half used events in six time zones around daylight-saving changes. Steps: waiting, clock jumps of up to 30 days either way, Past/Upcoming, saving, removing, enriching, refreshing, failed writes and retry, offline, opening an event, other tabs, inactive and background.
- **Saved:** all 9,549 comparisons of the complete native tree were equal: order, texts, labels, roles, states, styles and every other property. 1,030 of them were the first frame on return. Stale content behind another tab or in the background is not visible and was not compared.
- **Event Details:** all 2,254 comparisons were equal.
- **In `SavedScreen.tsx`** only the lines that sort and classify differ. The scroll view, keys, headings and card markup are those of `main`.
- **Boundaries:** ends, midnight for date-only events and for events without an end, days of 23 and 25 hours, and a midnight that does not exist. The card leaves in the same second as on `main`, also behind an opened event.
- **Away** for an hour, a day, 40 days or with the clock set back 2 days, in seven ways: the first frame is right and equal to `main`.
- **Domain modules:** order, states, prices, texts and reminder plans equal `main` for 60 generated sets in nine zones. Invalid zones, currencies and dates give the same errors.

## Idle minute

Equal at 5, 20 and 100 saved, once Saved has been opened:

| Where                               | Screen draws and cards | Formatters built | Dates formatted | Clocks running |
| ----------------------------------- | ---------------------- | ---------------- | --------------- | -------------- |
| Saved                               | 0                      | 0                | 60              | 1              |
| Event opened from Saved             | 0                      | 0                | 60              | 2              |
| Discover, Search, Settings          | 0                      | 0                | 0               | 0              |
| Event opened from another tab       | 0                      | 0                | 60              | 1 (Details)    |
| Background, on Saved or on Settings | 0                      | 0                | 0               | 0              |

So one date for each time zone is still formatted each second while Saved or an event is shown. No timer is left after the screens are removed. `main` drew every card 60 times in each of these cases. Discover's own day check is not in this table.

## Cards drawn

As on `main` for opening, returning, saving, removing, refreshing, Past/Upcoming and an event that ends: with 100 saved, 86 for each opening and return. Opening an event and going back: 0 on both. Two differences: leaving Saved for another tab draws the cards once (`main`: 0, apart from its tick), and returning from the background with nothing changed draws none (`main`: all).

## Faults

Ten deliberate breaks in a copy; eight were caught.

- **Reading only the selected tab** draws every card twice on the first opening from another tab. The existing test opened the app on Saved and missed it, so the statement in `implementation.md` that it fails without the fix was not right. "Opening Saved for the first time from another tab draws each card once" was added and catches it.
- **A passive instead of a layout effect in the clock** is not caught, because the test renderer runs both before it returns. That the catch-up comes before the paint was checked by reading the code only.

## Formatter reuse

Every kept formatter has a fixed locale and an explicit time zone or currency as its key. The phone's own locale and time zone are not used, so changing them cannot make one wrong. The phone's 12/24-hour setting on iOS was not checked.

## Findings, low, not blocking

`main` drew Event Details each second, which also refreshed two things that nothing else announces. Now they wait for the next draw:

1. "Details refreshed <time>" uses the phone's time zone. After the phone changes zone with an event open, it keeps the old local time.
2. While details cannot be loaded, a newer summary of the same event from Discover is not shown until something else changes.

Event times, groups and labels are not affected.

## Numbers

**Date work, release Hermes on a Mac**, load 4 to 5, n = 15, first of two similar runs, median ms:

| Saved | Each second | First open | Past       | An event ends | Save       | Reminders, on the day |
| ----- | ----------- | ---------- | ---------- | ------------- | ---------- | --------------------- |
| 5     | 4.1 → 0.005 | 4.0 → 0.06 | 2.1 → 0.01 | 4.0 → 0.03    | 4.8 → 0.05 | 1.7 → 0.09            |
| 20    | 19 → 0.01   | 20 → 0.21  | 17 → 0.06  | 19 → 0.07     | 22 → 0.17  | 6.6 → 0.36            |
| 100   | 139 → 0.015 | 139 → 1.3  | 144 → 0.28 | 140 → 0.27    | 144 → 0.92 | 35 → 2.1              |

This confirms the implementer's table, but "after" there has its formatters already. **The first use builds them.** One new process for each sample, n = 11:

| Saved | First open, after Discover | Reminder plan at launch, on the day |
| ----- | -------------------------- | ----------------------------------- |
| 5     | 4.3 → 0.58 (7x)            | 1.9 → 0.57 (3x)                     |
| 20    | 20 → 0.73 (27x)            | 6.7 → 0.97 (7x)                     |
| 100   | 138 → 1.8 (77x)            | 34 → 2.6 (13x)                      |

So 10x from 5 saved holds for the work each second and for all repeated date work. For the first open it holds from 20, and for the first reminder plan from 100.

**Real screens, jest**, five alternated rounds, n = 45 (first open 5), median ms:

| Saved | First open | Return    | Past, then Upcoming | An event ends | Save, with Discover |
| ----- | ---------- | --------- | ------------------- | ------------- | ------------------- |
| 5     | 18 → 18    | 6.2 → 5.3 | 15 → 13             | 2.6 → 1.9     | 16 → 4.3            |
| 20    | 14 → 8.1   | 13 → 6.6  | 28 → 19             | 8.9 → 3.2     | 21 → 7.8            |
| 100   | 55 → 22    | 57 → 17   | 127 → 41            | 57 → 13       | 122 → 30            |

The idle minute gave the same counts as reported: 300, 900 and 4,320 cards to 0, and 2,824, 13,624 and 94,084 formatters to 4.

## With the list

The `saved-list` patch applies cleanly to `51be2961` and gives `11977284fc69d4e5d6c1ca5a2c94c9f4170b0618`. With the added test the combined state is `664ced7a7916cdc0d7fc26c8735c0214ff93d14e`; the focus tests pass on it.

## Checks

`CI=true mise exec -- pnpm run check` on the final state `6e327908`: exit 0; mobile tests: 433 passed, 433 total.

## Not verified

- This version on any phone, emulator or simulator, including the iOS swipe back, scrolling, TalkBack and VoiceOver.
- 1,000 and 5,000 saved, and a slowed CPU, were not repeated.

Scripts and raw results are in `hunt/test-saved-part1/`.
