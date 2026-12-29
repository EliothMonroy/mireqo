# Current location implementation

Base `554fa0a`, branch `feat/current-location`, worktree `/Users/eliothmonroy/Documents/Github/mireqo/.worktrees/current-location` (authoritative). Nothing is committed yet.

## Changes

- `scripts/area-boundaries.mjs` writes `apps/mobile/src/domain/area-boundaries.json` (7 KB) from INEGI's web service; `scripts/area-boundaries.test.mjs` fails when an area of the backend has no boundary.
- `src/domain/area-finder.ts`: the area at a place, or the one with the nearest border.
- `src/data/device-location.ts`: permission, one lookup, 10 seconds at most. The only user of `expo-location`.
- `src/features/location/useMyLocation.ts` and `MyLocation.tsx`: the button and its messages, used by `LocationSelector`.
- `src/ui/Action.tsx`: the text of a busy button can be set.
- `src/features/settings/AboutScreen.tsx`: the new privacy text and INEGI's credit.
- `apps/mobile/app.json`, `package.json`, `pnpm-lock.yaml`: `expo-location` 57.0.24 and its settings.
- `architecture.md`: a section on current location.

## Checks

- `mise exec -- pnpm run check` passed on 2026-12-29. Tests: 660 passed, 660 total. State: `1861783e66c6b8470148801e9d9389aacf5b1817`.
- The finder was compared with INEGI's full boundaries at 400 random places, with separate code: no wrong area. This was a one-time check and is not in the repository.
- Development builds were made for both platforms by the coordinator. Results are in [devices.md](devices.md).

## After the tester's findings

- **T1:** `useMyLocation.ts` now calls the current choice function and not the one of the tap. A new screen test fails without this and passes with it.
- **T2:** `MyLocation.tsx` now has iOS read the messages aloud, with a screen test. It was not heard with VoiceOver.
- **T4:** closing the sheet now ends the lookup at once. `AreaSheet` tells `LocationSelector` whether it is open, and `useMyLocation` stops when that changes. The new test uses React Native's own `Modal`; it fails without this.
- Two more cases cover that a message is announced once on iOS, and not a second time on Android.
- `mise exec -- pnpm run check` passed on 2026-12-29. Mobile tests: 671. State: `b20ed5db5e3a57374745b7db5920d9f37f0e4348`.

## Limits

- An event link opened over the area step while the phone is still looking: the answer then moves onboarding on, over the event. Rare, and Back returns to it.
