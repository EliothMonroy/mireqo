# Saved rows implementation

Based on `main` at `6382ed5`.

| File                                        | Change                                                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `features/saved/SavedScreen.tsx`            | The markup of a row moved into the memoized `SavedRow`; the scroll view and the rest unchanged  |
| `features/saved/SavedScreen.clock.test.tsx` | Counts drawn cards for save, remove, one refreshed event, hide and show, and an event that ends |
| `architecture.md`                           | One sentence                                                                                    |

## Results

Cards drawn and times are in the PR text. JavaScript CPU ms, median (worst), jest with the real tabs and Discover mounted, runs alternated, load 8 to 37, V8 without JIT (at 1,000 with JIT). Actions that draw the same cards as `main`:

| Saved | To Upcoming           | Refresh all           | First open, with JIT |
| ----- | --------------------- | --------------------- | -------------------- |
| 5     | 6.8 (14) → 7.5 (11)   | 16 (21) → 15 (19)     | 17 (21) → 19 (27)    |
| 20    | 19 (26) → 17 (22)     | 25 (31) → 25 (33)     | 28 (31) → 27 (36)    |
| 100   | 78 (94) → 81 (127)    | 86 (123) → 76 (96)    | 75 (105) → 79 (98)   |
| 1,000 | 213 (352) → 286 (294) | 233 (324) → 244 (311) | –                    |

"To Upcoming" looked about equal in these runs on a busy Mac. The tester's quieter runs show that it takes more work at 100 saved; see `testing.md`. At 1,000 it was measured only with the JIT (n = 3).

## Assessment

Nothing changes that a person would notice at 5 to 20 saved. About 100 saved events would be needed. The implementer recommends not making a PR of this now.

## Checks

`CI=true mise exec -- pnpm run check`: exit 0; mobile 62 suites, 488 tests. State without documents: `a32f2f54279fd4da611d9923435f5ecc748c5715`. The new test fails on `main`.

Not verified: any device; the theme switch (jest replaces the hook, checked by reading only).

Scripts and raw results: `hunt/fix-saved-list/rows.sh`, `rows-*.jsonl`. The list version is kept there as `list-windowsize.patch`.
