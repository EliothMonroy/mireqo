# One card per save testing

**Result: testing passed.** Base `953ff46`, uncommitted state `92bb77725e8dc4d0677e36f3669c67cdf625ee91`. No product code or test was changed. Tester and reviewer were the same agent, independent of the implementer.

## Compared with main

`event-card.ts` of `main` and the new one ran with the same random steps, under jest. All temporary files are deleted.

- **The hook alone:** 300 sessions of 40 steps, both versions side by side on one store. All 98,400 comparisons of saved, ready, failed and offline were equal, and so was the snapshot that a tap at that moment passes to the store. The steps include double and triple taps in one update, writes that fail while others wait, retry, removal by another screen, taps before loading, a failed load and its retry, newer details and lists, the same event in two cards, a card that gets another event ID, and IDs such as `constructor` and `__proto__`.
- **The app:** 60 sessions of 14 steps with the real tabs, Discover, list, Search, Saved and Event Details, events repeated between sections, failed reads and writes. All 1,056 comparisons of the drawn tree were equal. After each step every Save or Remove button, also on screens behind, had the label and disabled state that belong to the store.

## Faults

| Deliberate break                       | Repository tests | Random sessions |
| -------------------------------------- | ---------------- | --------------- |
| The hook of `main`                     | Caught by 3      | Not applicable  |
| A card does not hear about its event   | Caught by 3      | Not run         |
| Ready before the store has loaded      | Caught by 1      | Not run         |
| A card keeps the first event ID it had | **Not caught**   | Caught          |

The last one cannot happen today: the lists key their cards by event ID, and React reads the value again on each draw. The implementer's three faults were not repeated, except the second.

## Numbers

Median of one save or removal, ms, `main` → this change, both orders. The last column is V8 without its compiler, because Hermes on phones has none either.

| Saving                        | Cards drawn | Implementer       | Tester            | Without the compiler |
| ----------------------------- | ----------- | ----------------- | ----------------- | -------------------- |
| On Discover                   | 10 → 1      | 2.2–2.3 → 1.1     | 1.8–2.1 → 0.5–0.8 | 7.1 → 2.3            |
| In a list, Discover behind it | 16 → 1      | 3.2–3.3 → 1.1     | 2.7–3.0 → 0.7–1.0 | 9.7–10.0 → 2.4–2.7   |
| In Search, Discover behind it | 16 → 1      | 2.7–3.3 → 0.8–0.9 | 2.6–2.9 → 0.7–0.8 | 9.7 → 1.9–2.1        |

The claim holds: 1 to 2 ms less, and 5 to 8 ms without the compiler. An event on two screens draws 2 cards; the repository test shows it.

**Cost:** three subscriptions instead of one. The hooks of 100 cards take 0.41 → 0.42 ms on the first draw, and 1.3 → 1.5 ms without the compiler.

## Checks

`pnpm run check` was not repeated: the implementer's run (exit 0; mobile 65 suites, 624 tests) covers the same state. After it only Markdown changed; `pnpm run format:check` passes.

## Not verified

Any phone, simulator or emulator, including TalkBack and VoiceOver.
