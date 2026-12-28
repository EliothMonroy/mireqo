# Saved rows review

**Verdict: Successful.** A change in Saved draws only the cards it affects, and the screen is the same as on `main`.

Reviewed: the difference with `main` at `6382ed5`, state `a32f2f54279fd4da611d9923435f5ecc748c5715`.

## Assessment

- **Correct:** everything a card shows comes from its props or from the theme hook. The store replaces a snapshot when it changes and never edits one, which `architecture.md` already requires. `testing.md` has the evidence.
- **Simple:** the markup moved into a component, and four props replace what it read from the screen. No simpler code gives the same result.
- **Scope:** one component, one test, one sentence in `architecture.md`. No dependency, stored data or backend change.

## Findings

None prevents success.

1. Low: switching from Past to Upcoming takes more work at 100 saved, 2 to 6 ms on its own and about 15 ms between other actions. It was missing in the PR text and is there now.
2. Low: the gain is not noticeable at 5 to 20 saved. The implementer recommends not making a PR of this now; that is for the user to decide.

Corrected in the documents: `implementation.md` said that switching to Upcoming is about equal without the JIT.

## Not verified

Any device. See `testing.md`.

## Delivery

Committed by the reviewer on `t3/10wh-fix-saved-rows`, then merged with `main` at `16e758d`. Not pushed; the coordinator pushes and opens the PR.
