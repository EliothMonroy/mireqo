# Implementation

State: implemented, tested and reviewed. This is a download and storage win, not a speed win.

## Changes

- `apps/mobile/assets/catalog/`: four JPEG files replace the four PNG files, same 1536 × 1024 pixels.
- `EventCard.tsx`, `WelcomeScreen.tsx`, `LocationSelector.tsx`: file extensions only.
- `scripts/artwork.test.mjs`: exactly these four `.jpg` files, 1536 × 1024, together under 1.5 MB. A first version, with the same limit, failed on the PNG files.
- `plans/discover-area-browsing/artwork.md`: names, conversion command, where the originals are, next to the prompts that made them.

The PNG originals are only in the Git history, at `abcf721`. File hashes in older plans describe their own time and are unchanged.

## Why JPEG

WebP was built first. In the coordinator's look on the iPhone simulator it showed empty pictures, up to the full 200 pt, for 6 to 9 frames after a jump to the top of a long list, and for one frame in one of three first openings of Saved. PNG and JPEG did not.

The source explains it. React Native 0.86.3 treats only `png` and `jpg` as pictures of the app (`React/Base/RCTUtils.mm:896`) and loads those at once, "to avoid flickers" (`RCTBundleAssetImageLoader.mm`). WebP is loaded and decoded in the background, and decoded pictures above 2 MB are not kept (`RCTImageCache.mm:20`); a card on a 3x phone needs 2.97 MB. The extension `.jpeg` would have the same problem, so the files are named `.jpg`.

## Sizes

| Bytes                         | Before     | After     | Saved             | Times smaller |
| ----------------------------- | ---------- | --------- | ----------------- | ------------- |
| art                           | 2,477,896  | 285,243   | 2,192,653 (88.5%) | 8.7           |
| market                        | 2,905,937  | 359,755   | 2,546,182 (87.6%) | 8.1           |
| music                         | 2,518,568  | 243,812   | 2,274,756 (90.3%) | 10.3          |
| outdoors                      | 2,986,721  | 367,965   | 2,618,756 (87.7%) | 8.1           |
| Four pictures                 | 10,889,122 | 1,256,775 | 9,632,347 (88.5%) | 8.7           |
| `expo export`, iOS folder     | 14,243,729 | 4,611,373 | 9,632,356 (67.6%) | 3.1           |
| `expo export`, Android folder | 15,523,230 | 5,890,907 | 9,632,323 (62.1%) | 2.6           |

Smallest saving in bytes: art; largest: outdoors. By ratio, market is the lowest and music the highest.

The export folder is the JavaScript and assets, not the app in the store. Both exports used the same base (`6382ed5`). An APK and an iOS app of this state were not built.

WebP is not smaller at the qualities that look right: at quality 90, which it needed to keep the grain, the four files took 1,342,406 bytes. At quality 80 they took 677,548, but lost visible grain.

## Quality

Quality 85, 4:2:0, baseline. None of the four originals has transparency or a color profile (`IHDR` color type 2, no `iCCP`), so they are sRGB by default and no color conversion was needed.

SSIM against the PNG after scaling both to 1896 pixels wide, the largest size a phone shows (632 dp card, 3x, landscape), lowest and highest of the four pictures, and the size of all four:

| Quality | 4:2:0 SSIM    | 4:2:0 bytes | 4:4:4 SSIM    | 4:4:4 bytes |
| ------- | ------------- | ----------- | ------------- | ----------- |
| 85      | 0.935 - 0.953 | 1,256,775   | 0.951 - 0.966 | 1,547,173   |
| 90      | 0.948 - 0.963 | 1,622,155   | 0.961 - 0.973 | 1,995,014   |
| 92      | 0.954 - 0.967 | 1,818,003   | 0.965 - 0.976 | 2,250,257   |

- At the displayed sizes no difference from the PNG was visible at 85, 4:2:0: all four pictures at the largest phone size, and `music` also as a normal phone card. The paper grain stays.
- Only when the file itself is enlarged 3 times, 4:2:0 shows faint color patches on plain paper and dark wood. The app never enlarges more than 1.23 times. 4:4:4 at 85 would avoid it for 0.29 MB more.
- The pictures contain no text. Hard edges and gradients were compared in `music`, `art` and `market`.
- Dimensions stay: a card needs up to 1,896 pixels on a phone and 1,264 on a 2x tablet, so 1,536 is not clearly too large.

Crops, scripts and all variants: `hunt/fix-artwork/crops-jpg/` and `jpg/`. The crops were scaled with ffmpeg, not by a phone. Contact sheet, PNG left and JPEG right at 100%: `hunt/artwork/contact-sheet.png`.

## Checks

- `pnpm run check` passed once on the final state: 62 mobile suites with 487 tests, 30 script tests. State: `ab4e61c917e1c462a0b137675690a6701877c06d`. Only Markdown changed after it.
- `main` received #41 (`f7e1e86`) after the check started; this branch does not contain it.

## Remaining

These exact files have not been seen in the running app: the simulator look compared formats before they were made. On Android JPEG was not looked at in the app; it is an ordinary drawable type there, and an earlier decoding test on the emulator read JPEG copies of all four. Nothing is left running, and the temporary worktree for the baseline export was removed.
