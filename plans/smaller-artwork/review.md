# Review: smaller artwork

**Verdict: Successful.** The four pictures take 1.26 MB instead of 10.89 MB, look the same at the sizes the app shows, and no reference to the old files is left.

Reviewed: the tree described in `testing.md`.

## Assessment

- **Simplest solution:** yes. Four files and six file names change; no dependency, setting or script is added.
- **JPEG instead of WebP:** supported by the simulator recordings. After a jump to the top, WebP had 9, 6 and 8 frames with an empty picture in three runs; PNG and JPEG had none. That JPEG was quality 80 from another encoder (2.0 MB together). The reason, the file extension, is the same for these files.
- **Test:** useful. It catches the return of large files and an extension that iOS loads later.

## Findings

None prevents success.

1. **The app gets about 9 MB smaller, not 10.** Android builds compress PNG files again: the four took 9.92 MB in an earlier APK, so about 8.7 MB is expected there. The PR text and the commit subject now say so.
2. **A record was inaccurate.** WebP's empty frame was at the first opening of Saved, in one of three runs, not at the first opening of the app. Corrected in `implementation.md` and the PR text.
3. **An existing Android build folder can stop the next release build.** Neither React Native's Gradle task nor Expo's bundler removes old pictures there, so `art.png` and `art.jpg` can both be present under one resource name. This is from reading the source, not from a build. Delete `apps/mobile/android/app/build` once. New checkouts are not affected.
4. The JPEG files no longer carry the content credentials that marked the PNG files as generated. `artwork.md` records their origin.

## Not verified

The exact files were not seen in the running app, and no complete app was built.

## Delivery

Committed on the feature branch by the reviewer, then `origin/main` merged. The result of the full check on the merged state is in the PR text. The coordinator pushes, opens the PR and cleans up.

**Risk: low.**
