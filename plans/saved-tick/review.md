# Saved tick review

**Verdict: Successful.** After Saved has been opened, the app no longer sorts, classifies and renders the saved events every second, neither on that tab nor behind others.

Reviewed: the uncommitted tree on `06456ea`, state `25feeabdd6a22d14216512e618ae517a1d856db5`, which I computed again and which is the state the tester passed. I ran the Saved, order, focus, Details and reminder tests again: 66 passed.

## Assessment

- **Clock:** correct. `now` is any instant at which every event is in its present state, not the current time. Its only users, Saved and Details, need nothing more from it. Each second it is compared with the nearest known end and event day on both sides, so a clock set back is noticed too. The layout effect runs again when the events, the focus or `now` change and checks at once, so a new event, a return or a jump is right before the next paint. It cannot loop: state is set only when an event changes state.
- **Formatter cache:** needed. Without it, opening, switching, saving and the reminder pass still build one formatter for each comparison or card. The contract allows one time zone and one currency, so it cannot grow.
- **Keys kept with each snapshot:** the least important part, because reused formatters already remove most of that cost. It still pays: a sort of 1,000 formats 1,000 times instead of about 20,000. It is safe because no code changes a snapshot after it is made; `architecture.md` now states that rule.
- **Virtualized list and memoized rows:** needed for the rest of the goal. The clock removes the idle work, but one ended or removed event would still render every card, and 1,000 saved would mount 1,000.
- **Stale handlers:** none found. A row gets its snapshot, readiness and store as props and is rendered when one changes, so a tap uses the latest snapshot. `refresh` reads the IDs from the store when it is called.
- **Layout:** I compared the margins with the old gaps for all combinations of dated, undated and empty groups; the sums are equal.
- **`architecture.md`:** matches the code. The one-second comparison remains; only the rendering each second is gone.
- **Scope:** as planned. No dependency, no change to stored data, no backend change.

## Evidence

I compared the main numbers with the raw results of both runs. The claims are honest:

- 10x holds for the date work from 5 saved events. It does not hold for opening the tab at small sizes: at 5 there is no gain in jest.
- First open at 20 saved with a slowed CPU is slower in jest: 131 → 178 ms (n = 8), because React Native's list modules load at that moment.
- The hunt's earlier Android run measured a prototype on an older `main`. It shows the size of the problem, not the result of this change.

## Findings

None prevents success.

1. Optional: the comment on `SavedRow` says that it is rendered only for its own event. When the first event leaves, the new first row is also rendered once, because its top margin changes.
2. Behind another screen a store change still sorts and renders Saved once. That keeps membership current during an iOS swipe back and is much cheaper than before.
3. During that swipe, an event that ended while Details was open can still be under Upcoming until the gesture ends. On `main` it was right within a second. Accepted in the plan's rule that nothing runs without focus; stated in the PR.

## Not verified

Any phone, emulator or simulator: scroll position, blank cells during fast scrolling, spacing, large text, screen readers, and the iOS gesture. The coordinator is measuring on Android, with a bundle from before the section keys were added; the result belongs in the PR.

## Delivery

Committed on the feature branch and rebased on `main` at `4ceaf4b` by the reviewer. The full check on that commit and the trial merges with the other open PRs are in the PR text. The coordinator pushes, opens the PR and cleans up, including the copy of `06456ea` in the benchmark folder.
