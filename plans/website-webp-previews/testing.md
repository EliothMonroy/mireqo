# Website WebP previews testing

Independent verification on 2026-12-28 of the version with the PNG fallback. **Required verification passes.** Tested state, without documents: `4890df428293009a1dc3891243dd7a82594febb0`, the same as in the implementer's full check, which is therefore cited and not repeated. The 10 website tests were run again and pass.

## Files

- The three preview PNG files and the three full-size PNG files are byte for byte those of `953ff46`.
- The WebP files are those of `8a5e70e`. Running the documented `cwebp` command on the PNG previews gave identical files: 910,045 → 155,804 bytes together.
- Compared with `953ff46`, the page only gets a `<picture>` with a WebP source around each unchanged `<img>`. Otherwise only `serve.mjs`, the two test files and these records change.

## Which format is downloaded

Taken from the requests that a temporary server received. It gave the page at `/mireqo/`, like GitHub Pages, answered 404 outside it and compressed text.

| Browser                                             | Requested previews |
| --------------------------------------------------- | ------------------ |
| Chrome at 320, 390, 820, 1440 and 2560 px           | Three WebP, no PNG |
| WebKit (this Mac's version) at 390 and 1440 px      | Three WebP, no PNG |
| Firefox at 1440 px                                  | Three WebP, no PNG |
| Chrome with WebP switched off, at the same 5 widths | Three PNG, no WebP |
| WebKit and Firefox, source with an unknown type     | Three PNG, no WebP |

The last row uses a copy of the page: these two browsers have no working switch for WebP, so it tests the step that an old Safari relies on, which is to skip a source with a type it does not know. All pictures loaded each time. For Firefox, `loading="lazy"` was left out in a copy, because its screenshot command never loads lazy pictures, on the old page either.

Bytes received by headless Chrome with an empty cache, headers included, one run each:

| Page                                 | Before  | After   | Less | Without WebP |
| ------------------------------------ | ------- | ------- | ---- | ------------ |
| Desktop 1440 × 900                   | 917,265 | 163,076 | 82%  | 917,317      |
| Phone 390 × 844 @3, before scrolling | 555,363 | 106,730 | 81%  | 555,415      |
| Phone, all three previews seen       | 917,265 | 163,076 | 82%  | 917,317      |

`<picture>` costs 50 bytes when the server compresses, and 648 when it does not. The implementer's totals are about 12 KB higher on both sides, because `serve.mjs` does not compress. There was no 404 and no console message.

## Layout

At all five widths, the position and size of the 46 elements on the page equal `953ff46`, also when the pictures cannot be loaded. With WebP switched off, the picture of the whole page is identical to `953ff46`, pixel for pixel. In WebKit the previews have the same place and size as before at 390 and 1440 px.

## Can a visitor see a difference?

No. The WebP files and what Chrome draws are the same as in the first verification, where before and after were compared side by side at full size and on 1x, 2x and 3x screens.

- Enlarging the pixels of a 2x screen twice more shows faint pale marks near "MIREQO" and "Tomorrow", and a slightly smoother paper texture. They are not visible at the size shown.
- Mean colour difference on the page (CIE76): 0.7 for discover and 1.1 for the other two.
- The flat brand red changes from 148,66,40 to 146,68,44, slightly closer to the real `#93442C` (147,68,44).

## Faults put into a copy

A missing WebP file, a missing PNG fallback, a source without its type, WebP also as the fallback, and a source with the wrong picture: the tests noticed all five. The deployment runs `page.test.mjs` first, which is where they fail.

## Not verified

The deployed site, a real phone, and a real old Safari. Loading time was not measured.
