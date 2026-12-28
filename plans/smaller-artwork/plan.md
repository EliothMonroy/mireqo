# Plan: smaller catalog artwork

Approved plan, as given by the coordinating agent (planner role) on 2026-12-27. "hunt" is the performance hunt's folder outside the repository.

## Goal

Replace the four PNG pictures in `apps/mobile/assets/catalog/` (10.9 MB) with WebP files of the same 1536 × 1024 pixels. This makes the download and the installed app smaller. It is not a speed improvement and must not be described as one.

## Do

1. Choose the lowest quality without a visible difference at the size the app shows: the 200 dp card on a 3x phone, the full width on a tablet, and the Welcome and area screens. Use a converter already on the Mac and record the command. No new dependency.
2. Update every reference and remove the PNGs from the app. Say where the originals remain.
3. Check WebP support for `require` on both platforms: React Native, Metro, Android resources, lowest supported versions, jest.
4. Measure file bytes and `expo export` output for iOS and Android before and after. No device; the coordinator arranges one look later.
5. Only small, useful tests.

## Out of scope

Other formats or sizes, remote event images, layout, `changelog.md`.

## Accepted when

The pictures look the same in every place, both exports contain only the WebP files, and `pnpm run check` passes. A look at a release build on Android and iOS remains for the device session.

## Change on 2026-12-27: JPEG

The coordinator chose JPEG after WebP showed empty cards on the iPhone simulator. The steps above apply with these differences: convert from the PNG originals to JPEG; compare quality 85, 90 and 92 with 4:4:4 and 4:2:0; keep anything that needs transparency as PNG; keep the colors in sRGB; keep the pixel size unless a smaller one is clearly enough. The branch moved to `main` at `6382ed5`.
