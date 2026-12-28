# Website WebP previews implementation

Branch, base and worktree are in [tasks.md](tasks.md). The WebP-only version is commit `8a5e70e`. The PNG fallback was added afterwards by decision of the planner ([decisions.md](decisions.md)). [testing.md](testing.md) and [review.md](review.md) cover the present version.

## Changes (under `apps/website`)

| File                                | Change                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `public/screenshots/*-preview.webp` | Three new files, made with cwebp 1.6.0 (`-m 6 -q 90 -sharp_yuv`)                                          |
| `public/screenshots/*-preview.png`  | Unchanged from `953ff46`; now the fallback                                                                |
| `public/index.html`                 | Each preview `<img>` is as on `main`, inside a `<picture>` with a WebP `<source>`                         |
| `serve.mjs`                         | The type `image/webp`                                                                                     |
| `test/page.test.mjs`                | Expects the WebP source, the PNG fallback and the link to the full-size PNG; files in `srcset` must exist |
| `test/serve.test.mjs`               | The existing server test also checks the type of a WebP file, and its name                                |

No other file of the present state names the previews; only the old plan in `plans/mireqo-webpage/` does. `architecture.md` and `build.md` need no change. Prettier has no parser for WebP and skips the files.

## Results

| File, bytes   | PNG     | WebP    | Less |
| ------------- | ------- | ------- | ---- |
| discover      | 156,169 | 35,546  | 77%  |
| event-details | 392,126 | 64,064  | 84%  |
| saved         | 361,750 | 56,194  | 84%  |
| Together      | 910,045 | 155,804 | 83%  |

Bytes received by headless Chrome with an empty cache, response headers included, one run each from `serve.mjs`:

| Page                                 | Before  | After   | Less |
| ------------------------------------ | ------- | ------- | ---- |
| Phone 390 × 844 @3, before scrolling | 569,279 | 121,245 | 79%  |
| Phone, all three previews seen       | 931,199 | 177,609 | 81%  |
| Desktop 1440 × 900 @2                | 928,938 | 175,348 | 81%  |

`<picture>` costs 648 bytes compared with the WebP-only version.

**Only one format is downloaded.** At phone, tablet (800 × 1000 @2) and desktop width the only screenshot requests are the three WebP files. With WebP switched off in Chrome (`Emulation.setDisabledImageTypes`), the only ones are the three PNG files, and all three pictures load.

The number of requests is the same. All three pictures loaded at 600 × 1304 and take the same space on the page. This server does not compress; GitHub Pages may compress the HTML, CSS and SVG, so totals there can differ a little. Loading time was not measured.

## What the pictures look like

All three were viewed beside the originals at full size, and enlarged 2x around the small text and the illustration.

- **Full size:** no difference seen. Every text is as readable as before, also the smallest grey lines and the red date line.
- **Enlarged 2x:** letter edges are equally sharp, without coloured fringes. Very faint pale marks appear in the flat background near some text and edges, for example below "MIREQO" and beside "Tomorrow". The paper texture of the illustration is slightly smoother.
- **In numbers:** ten sampled flat colours differ by at most 2 of 255. SSIM is 0.998 for discover and 0.990 for the other two.
- **On the page:** `<picture>` does not change the layout. At the three widths, the position and size of every element equal `953ff46`. Screenshots of the whole page are identical to the WebP-only version pixel for pixel, and with WebP switched off to `953ff46`. No CSS was changed.

## Checks

- The changed page test failed on the WebP-only page. Afterwards all 10 website tests pass.
- `CI=true mise exec -- pnpm run check`: exit 0. State without documents: `4890df428293009a1dc3891243dd7a82594febb0`. A first run stopped at the format of `tasks.md`; the second repeated only the steps that had not passed.

## Known limits

- Browsers without WebP load the PNG files, as heavy as before.
- **A merge to `main` deploys the live site** through `.github/workflows/static.yml`, because `apps/website/**` changes.

Not verified by the implementer: a real old Safari (only Chrome with WebP switched off), current Safari, Firefox, a real phone and the deployed site. For WebKit and Firefox, see [testing.md](testing.md).
