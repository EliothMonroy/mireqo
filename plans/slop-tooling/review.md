# Review: Tooling and website

## Verdict

**Successful** (2026-12-28).

Reviewed: the full diff against `6771e47`, new files included, in the state that [testing.md](testing.md) records. Its hash was computed again before the review and is the same. The passing full check was not repeated.

## What was checked

- **Build cache:** the key now covers the notification icon, and the old inputs are all still in it. Expo calls `uploadBuildCache` without catching errors and ignores its result, so a warning and `null` are right. A partial copy is still removed.
- **Start check:** `import.meta.main ?? <path comparison>` runs through a symbolic link and stays false when a test imports the script. It still runs on a Node without `import.meta.main`.
- **Android helper:** `gone` passes only after a read that found labelled elements and not the text. Its loop has no way into the next step. `stop` and `shot` use a running helper and never start one. Without a helper, only these two steps can run.
- **App and Metro config:** in the installed Expo, no `orientation` gives the same iOS orientations as `default`. TypeBox still resolves to its CommonJS entry through `isESMImport: false`.
- **pnpm:** the lockfile lost only the two removed entries and is accepted as frozen. The installed packages match the change.
- **Website:** each removed style rule repeats another rule or a default, or cannot apply. The content is unchanged. The layout measurements in testing.md support this.
- **Deleted tests:** what remains covers missing files, wrong links and images, missing alternative text, metadata, claims about the area and stores, the word limit, reduced motion and the focus style. Exact marketing copy and exact style values are no longer checked, as the approved audit decided.
- **Workflows:** both are unchanged and still valid. The Pages workflow runs `page.test.mjs`, which needs no installed packages.
- **Documents:** the changed passages of `architecture.md` and `build.md` are true. The removal condition that left the Metro comment is now in `architecture.md`.
- **Secrets:** none in the diff.

The tests of the Android helper, build cache, doctor, database reset and website were also run separately: 33 passed.

## Findings

None that prevent success. Optional:

- In the Worklets section of `architecture.md`, the new sentence stands before "Their native code is also left out". "Their" still means Reanimated and Worklets, but it reads less clearly now.
- `implementation.md` still says that the Android helper needs a device run. The later run in testing.md covers it.

## Known limits

- Older, not caused by this work: looking up a cached build can still stop the command when the entry disappears or cannot be read at that moment. On narrow screens, focusing the second preview does not scroll it fully into view.
- No native build was made. The website was checked only in Chromium.

## Delivery

- One commit on `codex/slop-tooling`, pushed, with a PR against `main`. The commit ID and URL are in the PR.
- The worktree and the branch are kept on purpose: the coordinator needs them for conflicts with the sibling PRs of the same audit.
- The emulator `Medium_Phone` is left running, because another tester uses it.
