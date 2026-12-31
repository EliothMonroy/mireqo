# Search hint implementation

Base `ad7b009`, branch `fix/search-hint`, uncommitted in `.worktrees/search-hint`.

## Changes

- `apps/mobile/src/features/search/SearchScreen.tsx`: `hintThatFits` chooses the hint from the room in the field and the text size. The condition for the clear button has a name now, because the room depends on it too.
- `apps/mobile/src/features/search/SearchScreen.test.tsx`: eight tests. Four of them failed before the change, for the cut-off cases. `apps/mobile/src/test/spanish.test.tsx`: one test for the three Spanish hints.
- `spec/ui-spec.md`, section 20: the shorter hints.

The numbers: 84 is the space around the field (2 × 24), its border (2 × 2) and the space in it (2 × 16). 48 is the clear button. At text size 1.0 the full English hint is about 223 wide (33 letters, 6.8 each) and the Spanish one 189 (29 letters, 6.5 each), measured in the pictures. The short ones have wider letters on average: "Search events" is 100 wide and "Buscar eventos" 110. The rule counts 6.6 for each letter and 30 more. By calculation, that leaves each hint at least 11% to spare for widths from 280 and text sizes up to 2.0, also on Android 13 and older, which enlarge the text in full.

## On Medium_Phone

2026-12-31, Android API 37, one new development build of this worktree, real local API.

- Widths of 320, 360 and 411, text sizes 1.0, 1.15, 1.3, 1.5, 1.8 and 2.0, English and Spanish: 36 pictures before and 36 after. After the change every hint is whole and centered.
- The pictures were taken with the first version of the rule, 7.5 for each letter, which had no room to spare for the short hints (F1 of the tester). The present rule changes two of the 36 cases, both in Spanish: at 320 with 2.0 "Buscar" instead of "Buscar eventos", and at 411 with 1.5 "Buscar eventos" instead of the full hint. The pictures show both texts whole in less room: "Buscar" at 320 with 2.0 next to the clear button, and "Buscar eventos" at 411 with 1.8 and 2.0. The four cases of the emptied field do not change.
- Emptied field after a search, with the clear button: whole in both languages at 320 with 2.0 ("Search", "Buscar") and at 411 with 1.3 ("Search events", "Buscar eventos"). Three of these four were taken with bold text on.
- Bold text without a search: whole at 411 with 1.3 (the full English hint) and at 320 with 2.0 ("Buscar eventos").
- A new text size makes Android start the screen again, on Discover, so the hint is always chosen anew.

A side effect: near the limit the shorter hint appears although the full one would just fit, for example in English at 320 with 1.0, at 360 with 1.15 and at 411 with 1.5, and after a search at 360 with 1.0.

Not looked at: a real phone, the fonts of other makers, widths other than these, and an iPhone, for which the code gives the same hint as before.

The emulator's settings were put back and compared, and it was closed. It was started without saving its state, so it begins again from its old snapshot, with the older build.

## Checks

`mise exec -- pnpm run check` passed on the state `3d62971673fc315bc620b968ef67ced137eab9d5`.
