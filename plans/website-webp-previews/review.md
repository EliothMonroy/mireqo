# Website WebP previews review

**Verdict: Successful.** Base `953ff46`, branch `t3/webp-website-previews`, state as in [testing.md](testing.md).

- **Correct:** current browsers download only the smaller WebP previews. Browsers without WebP get the same PNG files as before. The description, the size on the page and the links to the unchanged originals stay.
- **Small and in scope:** a `<picture>` around each of the three previews, one type in the local server and two test changes. No CSS and no new dependency.
- **Documents:** the website handoff asks for suitably optimized assets and for the originals, and both hold. `architecture.md` and `build.md` need no change. [decisions.md](decisions.md) says why the fallback replaces part of the plan.
- **Numbers:** repeated independently, and honest. Visitors on a slow connection notice it most, because the page is about 750 KB lighter. Nobody has measured the time.

## Rating

**No downside.** The first version (`8a5e70e`) had a trade-off: old Safari versions lost the previews, and cached pages could miss one after the deployment. The fallback removes both, for 50 bytes per visit. What is left does not affect a visitor: the loss of quality is only visible when enlarged beyond the size shown, and the repository holds 156 KB more.

## Delivery

Commit `8a5e70e` holds the first version, and the next commit on the branch adds the fallback. Both are in pull request 53. `changelog.md` is left to the coordinator, who also merges and removes the worktree. **A merge deploys the live site.**
