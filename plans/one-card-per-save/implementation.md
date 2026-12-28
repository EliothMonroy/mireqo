# One card per save implementation

Based on `main` at `953ff46`. Under `apps/mobile/src`:

| File                        | Change                                                                          |
| --------------------------- | ------------------------------------------------------------------------------- |
| `data/saved-context.tsx`    | `useSavedEvent(id)`: this event is saved, the store is ready, loading failed    |
| `data/event-card.ts`        | Uses it instead of `useSaved()`. The newest snapshot is still chosen at the tap |
| `test/saved-draws.test.tsx` | New: counts drawn cards with the real tabs, Discover, list and Search           |
| `data/event-card.test.tsx`  | One case: details that arrive after the card was drawn are used by its next tap |
| `architecture.md`           | One sentence                                                                    |

## Results

Jest with the real tabs and screens, two events in each of the five Discover sections and six in the list or Search. One save or removal is a press until React is done, timed 200 times after 40 to warm up. Each time is the range of the medians of three runs, in ms. The three runs before came first, then the three after, at a load of about 5 to 11.

| Saving                                        | Cards drawn | Time                    |
| --------------------------------------------- | ----------- | ----------------------- |
| On Discover, different events in each section | 10 → 1      | 2.2 to 2.3 → 1.1        |
| In a list, Discover behind it                 | 16 → 1      | 3.2 to 3.3 → 1.1        |
| In a list, the event is also on Discover      | 16 → 2      | 3.2 to 3.3 → 1.5 to 1.7 |
| In Search, Discover behind it                 | 16 → 1      | 2.7 to 3.3 → 0.8 to 0.9 |

The gain is about 1 to 2 ms for each save, less than the 5.5 ms the plan expected; the skeptic's setup was not repeated. Nobody measured a device. With this few cards nobody will see a difference. It grows with the number of cards loaded in lists.

## Limits

- When a save cannot be stored, the error message still draws the screens and all their cards, as before.
- Each card now has three small subscriptions instead of one. Every change asks each of them for its value.
- Seen but not changed: `data/event-details.ts` uses `useSaved()` only to get the store.

## Checks

- On `main` the three saving tests fail (every card is drawn) and the fourth, about loading, a failure to load and the connection, passes.
- Three faults made on purpose were each caught: a failure to load that is not reported, a card that does not hear about its event, and a snapshot chosen while drawing. Only the new case in `event-card.test.tsx` catches the last one.
- `CI=true mise exec -- pnpm run check` on the final state: exit 0; mobile 65 suites, 624 tests. State without documents: `92bb77725e8dc4d0677e36f3669c67cdf625ee91`.

Not verified: any device, simulator or emulator, and a theme change (the cards' theme hook and the code around them are unchanged). The benchmark was temporary and is deleted.
