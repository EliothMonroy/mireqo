# Demo catalog artwork

Generated with the built-in image_gen tool for this development-only catalog. Original illustrative scenes, not photographs of real events or venues. Coordinator visually inspected all four outputs: subjects and warm editorial palette match; no text, logos, or recognizable event/venue references. The PNG originals are 1536×1024 and were copied unmodified into the workspace; the app now uses JPEG copies (see below). Mobile implementer owns consumption and image-fallback checks.

## Shared prompt

Use case: illustration-story. Asset: original illustration cover for a clearly synthetic event catalog in the Mireqo mobile app. Wide landscape composition 3:2, important subject centered so it can crop to16:9. Sophisticated editorial cut-paper and lightly textured gouache style, bold simple forms, warm terracotta and apricot accents, cream, ochre and deep charcoal with restrained olive. Premium friendly cultural magazine aesthetic, rich visual depth, no gradients-heavy UI, no words/letters/numbers/logos/watermarks, no real person, actual event, recognizable venue or geographic landmark. Full bleed, no border.

## Subjects and saved files

- `apps/mobile/assets/catalog/music.jpg` — Subject: an intimate live music evening, abstract stage lights, acoustic guitar and drums with small anonymous audience silhouettes; rhythmic layered shapes, late-sunset atmosphere. This is illustration, not an actual event photograph.
- `apps/mobile/assets/catalog/market.jpg` — Subject: a lively outdoor craft and food market with terracotta awnings, fruit bowls, handmade pottery and small anonymous strolling figures; sunlit warm cream backdrop.
- `apps/mobile/assets/catalog/art.jpg` — Subject: a welcoming art workshop and gallery, oversized abstract canvases, ceramic vessels, brushes and easel, sculptural plant shapes; quiet creative daylight.
- `apps/mobile/assets/catalog/outdoors.jpg` — Subject: a gentle community park walk, winding path through sculptural leafy trees and wildflowers with tiny anonymous walking figures, rolling abstract hills and warm rising sun; fresh olive with warm apricot.

## JPEG copies

Since 2026-12-27 the app contains JPEG copies with the same 1536×1024 pixels. The PNG originals are only in the Git history; `git show abcf721:apps/mobile/assets/catalog/music.png > music.png` returns one of them. Always convert from an original. With `cjpeg` 3.2.2 (Homebrew package `jpeg-turbo`), in a folder with the four PNG files:

```sh
for f in art market music outdoors; do
  cjpeg -quality 85 -sample 2x2 -optimize -outfile $f.jpg $f.png
done
```

The originals have no transparency and no color profile, so they are read as sRGB, and so are the copies. The conversion also leaves out the PNG files' embedded content credentials (`caBX`). Keep the extension `.jpg`: on iOS, React Native loads only `png` and `jpg` files from the app at once. The reasons for the format and quality are in [smaller-artwork](../smaller-artwork/implementation.md).
