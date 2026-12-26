# Testing

Verdict: **PASS**, with one optional suggestion. Tested the uncommitted working tree on `ff2dbb7`, 2026-12-25.

## Found and fixed

- The first version identified the tested state by `git diff | shasum`, which missed staged changes and new files. The new command, in the "Compute budget" section of `implement_new_feature.md`, was run in a throwaway repository: two different staged versions, an edited new file, a deleted new file and a deleted tracked file each gave a different result, and repeated runs gave the same one. A file name with a space works.

## Suggestion

- An edit to Markdown alone also changes the result, and one hash cannot show that only Markdown differs. The tester then repeats a check that was not needed, which is safe but wasteful. Adding `-- ':!*.md'` after `-z` fixes this: with it, a Markdown edit kept the result and a code edit changed it. The command also gives another result outside the repository root.

## Checked

- Read the new section against `tester.md`, `reviewer.md`, `implementer.md`, `planner.md`, `build.md` and the rest of `implement_new_feature.md`: no contradiction found.
- Every link target in the five files exists, including the `#compute-budget` heading (checked before the fix, which changed no link).
- `WorkspacePath` exists in the `info.plist` of five of the six Mireqo DerivedData folders on this Mac. The sixth has no `info.plist`, so the rule leaves it alone.

## Not verified

- Whether agents follow the rules, and the measurements quoted in the plan.
