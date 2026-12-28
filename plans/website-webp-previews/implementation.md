# Website WebP previews implementation

Branch, base and worktree are in [tasks.md](tasks.md). Nothing is committed.

## Changes (under `apps/website`)

| File                                | Change                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `public/screenshots/*-preview.webp` | Three new files, made with cwebp 1.6.0 (`-m 6 -q 90 -sharp_yuv`)           |
| `public/screenshots/*-preview.png`  | Three files deleted. The full-size PNG files are unchanged                 |
| `public/index.html`                 | The three `src` values only                                                |
| `serve.mjs`                         | The type `image/webp`                                                      |
| `test/page.test.mjs`                | Expects the `.webp` previews and, as before, links to the full-size PNGs   |
| `test/serve.test.mjs`               | The existing server test also checks the type of a WebP file, and its name |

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
| Phone 390 × 844 @3, before scrolling | 569,279 | 120,597 | 79%  |
| Phone, all three previews seen       | 931,199 | 176,961 | 81%  |
| Desktop 1440 × 900 @2                | 928,938 | 174,700 | 81%  |

The number of requests is the same. All three pictures loaded at 600 × 1304 and take the same space on the page. This server does not compress; GitHub Pages may compress the HTML, CSS and SVG, so totals there can differ a little. Loading time was not measured.

## What the pictures look like

All three were viewed beside the originals at full size, and enlarged 2x around the small text and the illustration.

- **Full size:** no difference seen. Every text is as readable as before, also the smallest grey lines and the red date line.
- **Enlarged 2x:** letter edges are equally sharp, without coloured fringes. Very faint pale marks appear in the flat background near some text and edges, for example below "MIREQO" and beside "Tomorrow". The paper texture of the illustration is slightly smoother.
- **In numbers:** ten sampled flat colours differ by at most 2 of 255. SSIM is 0.998 for discover and 0.990 for the other two.
- **On the page:** the desktop screenshots before and after look the same.

## Checks

- Before the change, the two changed tests failed and the other 8 website tests passed. Afterwards all 10 pass.
- `CI=true mise exec -- pnpm run check`: exit 0. State without documents: `f4e4223cadc80b68e6e3d21e01b31dd27cbcbff4`. With the deletions uncommitted, `shasum` also prints three "No such file" lines, which do not change the hash.

## Known limits

- Safari before 14 (2020), and Safari 14 to 15.6 on macOS older than 11 Big Sur, show the description instead of the picture (corrected by the tester); the link to the PNG still works.
- A direct link to an old `-preview.png` address stops working. The page never linked to them.
- **A merge to `main` deploys the live site** through `.github/workflows/static.yml`, because `apps/website/**` changes.

Not verified: Safari, Firefox, a real phone and the deployed site.
