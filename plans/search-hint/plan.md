# Search hint plan

## Goal

On Android, the hint in the search field can always be read whole. Today a hint that does not fit on one line loses its end and moves up.

Spec: [ui-spec.md](../../spec/ui-spec.md), sections 20 (Search Input) and 78 (Accessibility).

## Cause

React Native gives a one-line field the height of one line. Android's `TextView.assumeLayout` then lays out the hint at the visible width of the field and, without an ellipsis setting, wraps it. The second line falls outside the field. React Native has no setting that ends a hint with dots on Android.

Seen on 2026-12-31 on `Medium_Phone` with the code of `main` (`ad7b009`). It is not only the largest text:

| Screen width | English is cut off from text size | Spanish is cut off from text size |
| ------------ | --------------------------------- | --------------------------------- |
| 320          | 1.15                              | 1.3                               |
| 360          | 1.3                               | 1.8                               |
| 411          | 1.8                               | 2.0                               |

Text sizes looked at: 1.0, 1.15, 1.3, 1.5, 1.8 and 2.0.

## Approach

On Android, show the longest of three existing texts that fits: the full hint, "Search events" (the name of the field), "Search" (the title of the page). Whether it fits is estimated from its number of letters, the text size and the width of the field, with at least 10% to spare for wider fonts. No new texts, no change on an iPhone, in the backend or in the contracts.

Not chosen: a second line in the field, which would make the page jump when someone types; a limit for the text size, which does not help on a screen 320 wide; measuring a hidden copy of the hint, which shows the wrong one first and needs more code.

## Acceptance criteria

| ID   | Criterion                                                                                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------- |
| AC01 | On Android, the hint is whole and centered at widths of 320, 360 and 411 and text sizes from 1.0 to 2.0, in both languages |
| AC02 | The hint is also whole when the field was emptied after a search and the button to clear it takes some of the space        |
| AC03 | The full hint stays at the usual size (1.0) on screens of 360 and wider, before a search                                   |
| AC04 | On an iPhone, the hint is the same as before                                                                               |
| AC05 | The full repository check passes                                                                                           |

## Verification

Tests of the chosen hint for each case, and pictures on `Medium_Phone` before and after. The change is only JavaScript, but the build on the emulator is older than `Add to calendar`, so the coordinator makes one new Android build.
