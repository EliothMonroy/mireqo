# Launch context early review

2026-12-28. **Successful**, in the second round.

- **Correct.** A launch asks for the context of the stored area together with the areas. The list of areas still decides, and no old context or early error reaches the screen in any case that was tried ([testing.md](testing.md)).
- **Findings of the first round, all resolved.** An hours-old context could be used when the areas failed as the app came back; the 30-second limit had no test; the records left out some of the extra requests.
- **Small and clear.** One effect and two uses of one rule, both in the areas query and independent of rendering. This is simpler than the first version.
- **In scope,** and `architecture.md` is true. It merges and passes together with PR #55.
- **Honest numbers.** One round trip less, measured again. People notice it at each launch with a chosen area, most on a slow connection. It was not measured on a phone.

**Rating: has a trade-off.** When the areas or the early context fail, the app is away for over 30 seconds meanwhile, or the stored area is no longer offered, a launch sends one or two requests more. Nobody sees this, but the server can get them while it already has problems.

Delivery: commit and PR on this branch. The changelog line is in the PR text, because one entry for several PRs follows.
