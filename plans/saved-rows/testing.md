# Saved rows testing

**Result: testing passed.** Base `6382ed5`, uncommitted state `a32f2f54279fd4da611d9923435f5ecc748c5715`. No product code or test was changed. Tester and reviewer were the same agent, independent of the implementer.

## Compared with main

The same random sessions ran on the `SavedScreen.tsx` of `main` and on this one, with the real tabs, Saved and Event Details, under jest: 450 sessions of 30 steps, phone in Tokyo, New York and Auckland, two thirds of them with events in six time zones.

- **Saved:** all 11,067 comparisons of the complete native tree were equal: order, texts, "Ended" and "Date passed", labels, states, colours and artwork. 1,016 of them were the first frame on return.
- **Event Details,** opened from a card: all 2,286 comparisons were equal.
- **Taps:** in each comparison every visible Remove button was pressed against a recorder. All 23,010 passed exactly the snapshot the store held at that moment, and the same content as on `main`.
- The steps include 643 theme switches while Saved or an event is open, 454 save/undo pairs in one update, 415 removals followed by saving an older summary, quick remove and save by button, refresh, failed writes and retry, clock jumps, offline, other tabs and background.

## What a card shows

- **Theme:** also tested with React Native's real `useColorScheme` and the event the phone sends. All cards change colour, shown or behind another tab.
- **Texts:** the language is fixed to English and dates use the event's own time zone. No text in a card depends on the current time except "Ended" and "Date passed", which is passed in. A card shows no reminder state.
- **Text size** is applied by the phone, not by this code. Checked by reading only.
- **Artwork:** a failed image is remembered by the card itself, as on `main`.

`main` never had newer data for a tap: a change of an event is always a new object, so its card is drawn again in the same update.

## Faults

| Deliberate break                | Repository tests | Sessions or theme test |
| ------------------------------- | ---------------- | ---------------------- |
| Cards compare only the event ID | Caught           | Caught                 |
| A tap keeps the first snapshot  | Caught           | Caught                 |
| Cards not memoized              | Caught           | Not applicable         |
| Cards keep the first theme      | Not run          | Caught                 |

## Numbers

Cards drawn are as reported at 5, 20 and 100 saved, also with reminders off. JavaScript CPU ms, median, V8 without JIT, load 5 to 14, so less busy than the implementer's runs; n = 27 at 20 and 100 (both orders), 9 at 5:

| Saved | Save an event | Remove the first | An event ends | Return to Saved |
| ----- | ------------- | ---------------- | ------------- | --------------- |
| 5     | 21 → 12       | 19 → 12          | 5.4 → 2.0     | 18 → 13         |
| 20    | 39 → 13       | 37 → 13          | 15 → 2.0      | 26 → 13         |
| 100   | 126 → 15      | 139 → 15         | 61 → 3.4      | 79 → 14         |

At 100, "about 10 times" is right for removing (9 to 10 times) and for an event that ends (18 times). Saving is 8 times and returning 5 to 6 times. At 5 nothing reaches 3 times.

**First open** (n = 17 at 20 and 100): 28 → 30 ms at 20, and 83 → 85 ms at 100. A little slower rather than faster.

**Past to Upcoming at 100 is slower**, which the implementer had put down to the JIT:

- Between the other actions: 56 → 71 ms, in every process and in both orders, without overlap (n = 27).
- Repeated on its own: 62 → 64 ms (n = 80); with a garbage collection before each switch 61 → 66 ms (n = 40).

So drawing new rows costs a few ms more at 100, and the rest depends on what ran before. The cause of that rest was not found. At 20 it is 1 ms.

## Checks

The implementer's full check covers this state. The reviewer runs it again on the state merged with `main`.

## Not verified

- **No device run:** no phone, emulator or simulator, so neither the scrolling, TalkBack and VoiceOver, nor the times on a phone.
- 1,000 saved was not repeated.

Scripts and raw results: `hunt/review-saved-rows/`.
