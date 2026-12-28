# Website WebP previews testing

Independent verification on 2026-12-28. **Required verification passes.** Tested state, without documents: `f4e4223cadc80b68e6e3d21e01b31dd27cbcbff4`, the same as in the implementer's full check, which is therefore cited and not repeated. The 10 website tests were run again and pass.

## Files

- The three full-size PNG files are byte for byte those of `953ff46`. In `public`, only `index.html` and the previews differ.
- Running the documented `cwebp` command on the old previews gives byte-identical WebP files: 910,045 → 155,804 bytes together.
- No file outside the historical plan in `plans/mireqo-webpage/` names a deleted file.

## Page under a sub-path, like GitHub Pages

A temporary server gave the page at `/mireqo/`, answered 404 outside it and compressed text. Bytes received by headless Chrome with an empty cache, headers included, one run each:

| Page                                 | Before  | After   | Less |
| ------------------------------------ | ------- | ------- | ---- |
| Desktop 1440 × 900                   | 917,265 | 163,026 | 82%  |
| Phone 390 × 844 @3, before scrolling | 555,363 | 106,680 | 81%  |
| Phone, all three previews seen       | 917,265 | 163,026 | 82%  |

The implementer's totals are about 12 KB higher on both sides, because `serve.mjs` does not compress. There were 7 requests each time, no 404 and no console message. The three links open the full-size PNG files.

## Can a visitor see a difference?

No. Before and after were compared side by side at full size and as drawn by Chrome at 1x, 2x and 3x desktop, a 2x tablet and a 3x phone. The page shows a preview up to 382 px wide, so 2x and 3x screens enlarge the 600 px files, before as well as after. Text, edges and illustration look the same there.

- Enlarging the pixels of a 2x screen twice more shows the faint pale marks near "MIREQO" and "Tomorrow", and a slightly smoother paper texture. They are not visible at the size shown.
- Mean colour difference on the page (CIE76): 0.7 for discover and 1.1 for the other two. The larger values are in the illustration's texture and along edges.
- The flat brand red changes from 148,66,40 to 146,68,44. Chrome drew the old PNG, which has a colour profile, slightly off; the new value is closer to the real `#93442C` (147,68,44).

## Other edge cases

- **WebKit (this Mac's version):** all three pictures load and look right.
- **Firefox:** all three pictures are drawn. Its screenshot command leaves out lazy pictures, with the old page as well, so they were checked in a copy without `loading="lazy"`.
- **A server that does not know the WebP type** (`application/octet-stream`): Chrome draws the same pixels.
- **Faults put into a copy:** a missing WebP file, a `src` with the deleted PNG, a lost `image/webp` type, a link to the preview instead of the original, and a wrong preview. The tests noticed all five. The deployment runs `page.test.mjs` first, which finds all of them except the type of the local server.

## Correction to the records

"Only Safari before 14" was incomplete. According to caniuse, Safari 14 to 15.6 also needs macOS 11 Big Sur or later. `decisions.md` and `implementation.md` now say so; `plan.md` stays as approved.

## Not verified

The deployed site, a real phone, and an old Safari. Loading time was not measured.
