# Testing

**Result: passed.** One agent did the independent test and the review, because the change is small.

Tested: the uncommitted tree on `6382ed5`, state `ab4e61c917e1c462a0b137675690a6701877c06d`, the state of the implementer's full check. The tester then changed only `scripts/artwork.test.mjs`; the state became `a36367594061638af12db97689ee341234dd2535`. The full check runs again after the merge with `main`; its result is in the PR text.

## Files

| Check                                                       | Result                                                                                                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sizes                                                       | 285,243 + 359,755 + 243,812 + 367,965 = 1,256,775 bytes, as stated                                                                                |
| Recipe in `artwork.md`, run on the originals from `abcf721` | Four files, byte for byte the same                                                                                                                |
| Originals                                                   | 8-bit RGB, no transparency, no color profile, no orientation; same files at `6382ed5`                                                             |
| JPEG files                                                  | Baseline, 8-bit, three components, 4:2:0, 1536 × 1024, no EXIF and so no orientation, complete to the end marker. Ordinary for every JPEG decoder |
| Color profile                                               | None in the file; macOS reads them as sRGB, like the originals                                                                                    |

## Pictures

SSIM and PSNR in RGB against the originals, both scaled with ffmpeg:

| Width in pixels            | SSIM          | PSNR, dB    |
| -------------------------- | ------------- | ----------- |
| 1,056 (phone card, 3x)     | 0.962 - 0.975 | 37.6 - 39.9 |
| 1,536 (the file)           | 0.924 - 0.948 | 34.6 - 36.9 |
| 1,896 (largest on a phone) | 0.935 - 0.953 | 36.0 - 38.4 |

- The average color moves by at most 0.2 of 255 levels in any channel, and by at most 1.6 in any block of 32 × 32 pixels. There is no color shift.
- Ten pairs of crops at 1,896 pixels wide: dark figures and dark paper, the lamps and the sky, paper grain, the edge of the sun, awnings, leaves and flowers. No difference was visible.
- Four pairs enlarged 4 times: grain in dark areas and on plain paper is slightly softer, with faint color patches. No banding, and no clear ringing at hard edges.

## App

- No code, test, script, website or current document refers to the PNG files. Older plans keep their names and hashes as records of their time.
- In the implementer's exports for iOS and Android, each new file is present once, byte for byte, and no old one. Folder sizes match the table.
- React Native 0.86.3 source: the claim about `png` and `jpg` on iOS is correct.

## The size test

It failed, as it should, with an extra PNG, a PNG named `.jpg`, a picture of half the size, and files of quality 92 (1,818,003 bytes). It passed with a progressive JPEG, which is also valid.

Changed by the tester: it now ignores hidden files. macOS can put a `.DS_Store` in the folder; Git ignores that file, but the test failed on it.

## Not verified

- The exact files were not seen in the running app.
- The size of a complete Android or iOS app was not measured.
