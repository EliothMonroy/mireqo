# Website WebP previews decisions

From the approved plan:

- **WebP only, no fallback.** Safari before 14 (2020), and Safari 14 to 15.6 on macOS older than 11 Big Sur, show the description instead of the picture. The link to the full-size PNG still works there.
- **The full-size PNG files stay** and stay linked, because the website handoff asks to keep the originals. It allows optimized copies that keep content and readability.
- **Quality 90 with `-sharp_yuv`,** made from the existing previews at the same 600 × 1304 pixels.

By the implementer:

- **One check added to `serve.test.mjs`** beyond the plan: the preview server names the type `image/webp`. Without it nothing would notice if that line were lost, because browsers show the picture anyway.
- **The branch keeps the `t3/` name** that it was created with, instead of the `codex/` prefix.
