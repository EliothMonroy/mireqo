# Website WebP previews plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

**Goal:** the three preview screenshots on the product page (`apps/website/public/screenshots/*-preview.png`) weigh 910 KB of a page that is otherwise about 18 KB. Serve them as WebP: about 156 KB. An independent skeptic could not break this and tested it.

## Scope

1. In `apps/website/public/screenshots`, for discover, event-details and saved: `cwebp -m 6 -q 90 -sharp_yuv $n-preview.png -o $n-preview.webp`, from the existing preview PNG with the same pixel size. Then delete the three `-preview.png` files.
2. `index.html`: change only the three `src` values. Keep the links to the full-size PNG files (the approved handoff requires the originals), width, height, alt, loading and decoding.
3. `apps/website/test/page.test.mjs` line 76: `-preview\.png` becomes `-preview\.webp`. `apps/website/serve.mjs`: add the type `image/webp`.
4. Check whether any other file names the previews (documents of the present state, not the historical records in `plans/`), and whether prettier or other checks touch the new files.
5. Look at all three WebP files next to the originals at full size, and enlarged 2x around small text, before accepting them.

**Out of scope:** a JPEG fallback or `<picture>`. Only Safari before 14 (2020) lacks WebP, and the link to the PNG still works there. This is the known limit.

## Measurements

File sizes, and the bytes the page loads before and after, from the local website server in one headless Chrome.
