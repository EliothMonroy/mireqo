# Plan: lists load ahead

Approved plan, as given by the coordinating agent (planner role) on 2026-12-27. "hunt" is the performance hunt's folder outside the repository.

## Goal

"See all" lists load the next page before the person reaches the end, so that they do not stop and wait.

## Evidence

66 events need 10 taps on "Load more events" and 4.5 s of waiting at 400 ms RTT (1.5 s at 100 ms). Loading about two screens early brought that to 0 in a prototype, with the same requests and bytes for a full read and none extra without scrolling. Search loads by itself, but only half a screen early, and still stops for 3.4 s at 400 ms.

## Scope

`EventListScreen.tsx`, and Search's distance if the same small change is right there. Share code instead of copying it. No new dependency.

## Rules

- Follow "Pagination / More Results" in `spec/feature-spec.md` and "Incremental Loading" in `spec/ui-spec.md`. Both ask for this: browsing continues, and results load during scrolling with a compact indicator.
- The button and its texts stay as the fallback and for screen reader users. A page that failed is not asked for again automatically; its error and retry stay.
- Never load while the list is stale, renewing, filtering, offline or already loading. Never request a page twice. Never load on mount without scrolling, unless the list is shorter than the screen.
- The rows being read do not move, and the footer does not flicker.
- `onEndReached` can fire repeatedly or after a filter change.

## Verification

Before and after with real routes and sockets at 20, 100 and 400 ms, and 400 ms with 400 kbps, n >= 5: total time stopped for a reader at 1,000, 3,000 and 6,000 dp/s; requests and bytes for no scroll, one screen and a full read; a lost answer, a connection dropped in mid-page, offline then online, and a list of 1,000 events. A test for each rule. No device.
