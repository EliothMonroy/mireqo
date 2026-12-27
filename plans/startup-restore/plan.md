# Startup restore

Goal: the number of saved events must not delay the first screen, and restoring them must not freeze the JS thread.

Base: `main` at `06456ea`. The coordinator is the planner; this is the approved plan.

## Evidence

Report of the performance hunt, candidates A and B (release Hermes host). The saved restore is queued ahead of the area read, and nothing is drawn until the area is known: 22 ms at 100 saved, 224 at 1,000 and 1,083 at 5,000, 3 to 4 times that on a slowed CPU. Parsing then blocks the JS thread in one piece for nearly the same time. Prototype: 0.39 ms until the area is known and a 12 ms block at 1,000. On the Android emulator (release Hermes) `parseSnapshot` costs about 0.3 ms per event.

## Work

1. Read the area, and the other small preferences, before the saved events. Remove the repeated `initialize()`/migration transactions of the preference stores that share one storage, if that is simple and safe. A first launch must still migrate, a failed initialization must still be retried by "Retry", and appearance must still be applied before the first screen. Reminders also use the preference storage and depend on both.
2. Make restoring cheap. `parseSnapshot` runs TypeBox's interpreted `Value.Check` about three times over the same event. Choose the smallest change that gets the block below 1/10, in this order of preference: one check for each snapshot against one schema; a generated or compiled validator; slices that yield to the UI.
   - With slices, `ready` becomes true only when all are loaded, with no writes before that.
   - A generated validator file must be made by a script, with a test that fails when it is out of date and a comparison test against `Value.Check` on many mutated inputs, including dates, URLs and time zones.
   - No slow runtime compile at launch (measured 7 ms, 28 ms slow).
   - If the simple changes reach the goal for the time to the first screen and split the freeze into blocks under about 16 ms, that is preferable to generated code. Say clearly if 10x is not reached without it.
3. Keep the rules: shared contracts define what is valid; one malformed row gives "Saved events could not be restored. Retry loading." and the same retry; an identity mismatch fails; the order of later writes stays; `serializeLocalIO` keeps local work serialized; a failed area read shows the existing recovery.

Update `architecture.md` if the described order changes.

## Out of scope

SavedScreen; sorting and formatting in `domain/saved-event.ts` (only `parseSnapshot` there); the refresh (`data/saved-refresh.ts`, and a batch operation in `saved-store.ts`; only `hydrate` there); storing the catalog between launches, which is a product decision.

## Verification

Measure before and after for 0, 5, 100, 1,000 and 5,000 saved, with details and summary-only, with varied dates and `updatedAt` values: time until the area is known, longest JS block, total time until Saved is ready, native calls and transactions. Bad conditions: slowed CPU (`taskpolicy -b`), one corrupt row among 1,000, a tap on Save while restoring, a first launch with an empty database, a failing database open followed by a retry. Do not use or stop the database VM, or an emulator or simulator.
