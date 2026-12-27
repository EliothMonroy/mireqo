# Saved tick review

**Verdict: Successful.** After Saved has been opened, the app no longer sorts, dates and draws the saved events every second, neither on that tab nor behind others. This replaces the review of the first version, which included the virtualized list.

Reviewed: the difference with `main` at `abcf721`, state `6e327908866e7750b8193fe96b2d1ba968d237f3`, which I computed again and which is the state the tester passed.

## Assessment

- **Clock:** correct. `now` is an instant at which every event is in its present state, not the current time; Saved and Details need nothing more from it. A clock set back is noticed too. The layout effect checks at once when the events, the tab or `now` change. It cannot loop, because state is set only when an event changes state.
- **Selected tab:** the route reads the focus and the selected tab. Each is needed: the first for drawing once on opening, the second for being right behind an event opened from Saved.
- **Formatter cache:** needed, and it cannot grow, because the contract allows one time zone and one currency.
- **Keys kept with each snapshot:** safe, because no code changes a snapshot after it is made. `architecture.md` states that rule.
- **Scope:** `SavedScreen.tsx` keeps the scroll view, keys and markup of `main`. No dependency, no change to stored data, no backend change. Nothing of the list is left in the code or in `architecture.md`.

## Evidence

- I ran the domain, Saved, focus and Details tests again: 100 passed.
- With the `SavedScreen.tsx` and `saved-context.tsx` of `main` put back for one run, "an idle minute renders nothing and builds no formatter" fails, as claimed. The state was the same again afterwards.
- I compared the tester's recorded sessions again: 9,549 comparisons of Saved and 2,254 of Event Details, no difference.
- The jest medians, and the emulator medians for the work each second and for the launch with reminders, match the raw results.
- A trial merge with #36 conflicts in exactly the three files named in the PR text.
- The full check was not repeated: the tester ran it on this state, and only Markdown changed since.

10x holds for the work each second and for repeated date work from 5 saved events. Whole actions that draw cards gain at most about 5 times, and little at 5 saved apart from saving.

## Findings

None prevents success. All three are in the PR text.

1. Low: after the phone changes its time zone with an event open, "Details refreshed" keeps the old local time until the next draw.
2. Low: while details cannot be loaded, a newer summary from Discover appears only with the next draw.
3. Leaving Saved for another tab draws the cards once more than on `main`, which drew them every second.

Corrected in the documents: `implementation.md` named the wrong test for the double drawing and claimed 10x from 5 saved for the first use too.

## Not verified

This version on any phone, emulator or simulator, including the iOS swipe back. The emulator builds also contained the list. That the clock catches up before the paint was checked by reading the code only.

## Delivery

Committed on the feature branch by the reviewer. The coordinator pushes, updates PR #38 and cleans up, including the copies of `main` in the benchmark folders.
