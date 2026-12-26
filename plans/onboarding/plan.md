# Onboarding plan

Status: approved by the user on 2026-12-26. Product choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Goal

A person who opens Mireqo for the first time learns what it is for, chooses an area, can choose interests, and lands on Discover. Nobody sees these steps again afterwards.

Spec references: high-level section 11; feature spec 7; UI spec sections 48 to 52 and 94.

## Existing implementation

- With no stored area, Discover and Search show `LocationSelector` with a picture and "Good things are close by." It already works as an unplanned first step. Saved and Settings are reachable without an area.
- `InterestsScreen` at `/interests` has one `Done` button. Discover and Settings open it.
- The area and interests are saved on the phone as soon as they are tapped, and each has a message and retry when that fails.
- `AppearanceGate` draws nothing until the stored appearance is read.

## Behavior

Three steps, one screen each, without the tab bar:

1. **Welcome.** A picture, `Discover something to do`, one sentence, and `Get Started`. It works without a connection.
2. **Area.** `Where do you want to explore?`, the areas, and the existing notice that events are demonstrations. Tapping an area saves it and goes to step 3. If areas cannot be loaded, the existing message and retry appear here.
3. **Interests.** `What are you into?` with the existing choices. The button says `Skip` while nothing is chosen and `Continue` once something is. Both open Discover.

- **Back** goes to the previous step, with the Android button and the iOS gesture, and keeps what was chosen. From Welcome, Android Back leaves the app. After step 3, Back never returns to onboarding.
- **When it appears.** Only when the phone was read successfully and has no stored area. Everyone who already chose an area goes straight to Discover, including after this update.
- **Closed early.** Before an area is chosen, the next launch starts at Welcome. After it, the next launch opens Discover; interests are still offered there and in Settings.
- **Failures.** If the stored area cannot be read, the person may have finished onboarding before, so the existing selector with `Retry local preferences` appears instead. If a stored area is no longer offered, the existing selector appears too. If the area cannot be saved, it applies for this session, a message with a retry appears on step 3, and the next launch starts at Welcome.
- **Event links** (`mireqo://event?id=…`) open the event even before onboarding. Leaving the event then shows Welcome.
- **No flashes.** A new person never sees Discover or the tab bar first, and a returning person never sees Welcome.

### Welcome text

> **Discover something to do**
>
> Find music, markets, art and outdoor events in the area you choose.

The spec's example names sports and food, and says "happening around you". Mireqo has four categories (Music, Market, Art and Outdoors) and does not know where the person is, so the text names only what is there. Review it when categories or real events are added.

## Affected areas

| Area                               | Change                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Backend, contracts, database, jobs | None                                                                                                          |
| `features/onboarding`              | The Welcome screen                                                                                            |
| `features/location`, `interests`   | The heading and the button text can be set by the screen's owner; Discover, Search and Settings look the same |
| `app`, `bootstrap`                 | Onboarding routes above the tabs, and the decision at launch                                                  |
| Documents                          | `architecture.md` (how completion is known), `changelog.md` and these records                                 |

No new dependency, permission, native configuration, stored value or local database migration. No native build is needed. The privacy text stays accurate.

## Risks

- Choosing the area in step 2 makes onboarding "complete" while step 3 is still to come. The launch decision must be made once and kept until step 3 ends, also when Android recreates the screen after a rotation or theme change.
- Redirecting at launch can show one frame of Discover or an empty tab bar. This needs a device check with recordings on both platforms.
- An area tap is ignored while the stored area is still being read. Onboarding appears only after that read, so it must not be affected.
- Existing router tests start without onboarding; they must keep starting with a stored area or state clearly that they are first launches.

## Acceptance criteria

| ID   | Criterion                                                                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------- |
| AC01 | A first launch shows Welcome, then areas, then interests, then Discover for the chosen area, with no tab bar until Discover |
| AC02 | Interests can be skipped; chosen ones appear in Recommended For You at once                                                 |
| AC03 | Back works between steps on both platforms and keeps choices; after finishing it does not return to onboarding              |
| AC04 | Later launches, and people who already had an area, open directly in Discover with their data unchanged                     |
| AC05 | Closing early behaves as described, before and after choosing an area                                                       |
| AC06 | Without a connection Welcome works, and the area step shows a message with a working retry                                  |
| AC07 | A failed read or save, or an area that no longer exists, leaves the app usable and never hides the retry                    |
| AC08 | An event link opens its event before onboarding, and leaving it shows Welcome                                               |
| AC09 | No Mireqo screen flashes before the right one, in light and dark                                                            |
| AC10 | Headings, labels, 48-point targets, landscape and the largest text work on the three steps                                  |
| AC11 | Settings and Discover can still change the area and interests exactly as before                                             |

## Not included

`Use My Location`, a page counter, a way to see onboarding again, notification permission, accounts, and real event sources.

## Verification

Screen and router tests for first, interrupted, returning and failed launches; `CI=true mise exec -- pnpm run check`; an independent tester; then Android and iOS runs by the coordinator.

A first launch needs a phone without a stored area. On Android this uses a temporary read-only copy of the existing `Medium_Phone`, so its own data is never changed. On the existing iPhone 17 simulator, Mireqo's data is backed up first and restored afterwards, after agreeing its use with the other projects.
