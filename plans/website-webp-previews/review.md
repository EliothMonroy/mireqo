# Website WebP previews review

**Verdict: Successful.** Base `953ff46`, branch `t3/webp-website-previews`, state as in [testing.md](testing.md).

- **Correct:** the three previews are the old pictures in a smaller format, with the same pixels, description, size on the page and link to the unchanged original.
- **Small and in scope:** three `src` values, one type in the local server and two test changes. No new dependency.
- **Documents:** the website handoff asks for suitably optimized assets and for the originals, and both hold. `architecture.md` and `build.md` need no change.
- **Numbers:** repeated independently, and honest. Visitors on a slow connection notice it most, because the page is about 750 KB lighter. Nobody has measured the time.

## Rating

**Has a trade-off:** very old Apple browsers no longer show the three previews: Safari before 14 (2020), and Safari up to 15.6 on macOS before Big Sur. They show the description, and the link to the full-size picture still works. A JPEG fallback would avoid this, but the approved plan leaves it out.

Two smaller effects need no action. The quality loss is only visible when enlarged. A page opened shortly before the deployment, or still cached, can ask for a deleted preview until it is reloaded.

## Delivery

Commit, push and pull request follow this verdict; the pull request records them. `changelog.md` is left to the coordinator, who also merges and removes the worktree. **A merge deploys the live site.**
