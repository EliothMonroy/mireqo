# Saved rows plan

**Goal:** a change in Saved draws only the cards it affects.

`main` draws every saved card again when an event is saved, removed or ends, and on each return to the tab.

## Scope

- Memoize the row inside the existing scroll view. Same layout, order, texts and labels.
- A row depends on its snapshot, its Past label, whether the store is ready, and the store. The card and the row read the theme themselves. The app has one language.
- Taps use the snapshot the row was drawn with, which is always the latest one, because a changed snapshot is a new object.

**Out of scope:** opening Saved, switching to Upcoming, and a refresh. They draw the same cards as before.

**Tried and not taken:** a virtualized list. It opens long lists faster, but the first open was slower at 5 and 20 saved, it can change scrolling and screen readers, and it pays only from about 100.
