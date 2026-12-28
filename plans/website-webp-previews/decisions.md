# Website WebP previews decisions

From the approved plan:

- **The full-size PNG files stay** and stay linked, because the website handoff asks to keep the originals. It allows optimized copies that keep content and readability.
- **Quality 90 with `-sharp_yuv`,** made from the existing previews at the same 600 × 1304 pixels.

Changed by the planner on 2026-12-28, after the first review:

- **`<picture>` with the PNG previews as fallback, instead of WebP only.** The plan ruled this out because only Safari before 14 seemed to lack WebP. The review found that Safari 14 to 15.6 on macOS older than 11 Big Sur lacks it too, and called the lost pictures a trade-off. The fallback removes it for about 650 bytes of HTML. The three `-preview.png` files are back unchanged, so old outside links and cached pages keep working too. This replaces "Out of scope" and the deletion in [plan.md](plan.md).

By the implementer:

- **One check added to `serve.test.mjs`** beyond the plan: the preview server names the type `image/webp`. Without it nothing would notice if that line were lost, because browsers show the picture anyway.
- **The branch keeps the `t3/` name** that it was created with, instead of the `codex/` prefix.
