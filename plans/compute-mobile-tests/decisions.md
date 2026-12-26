# Decisions

- `--forceExit` applies to passing runs too. Jest still prints a notice when something was left open.
- A `waitFor` that will fail now takes 5 s instead of 1 s to do so.
- The user asked for one pull request for each saving. All of them would add the first line of `changelog.md` and conflict after every merge, so the entry is left out here and added once after merging.
