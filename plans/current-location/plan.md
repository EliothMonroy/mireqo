# Current location plan

Status: approved on 2026-12-29 (Q01 to Q04 in [decisions.md](decisions.md)). Tasks are in [tasks.md](tasks.md).

## Goal

A person taps `Use My Location` and Mireqo opens the area they are in, without looking for it in the list. Choosing by hand keeps working without any permission.

References: feature-spec Spec 5 (Location Selection) and onboarding step 2; ui-spec sections 44, 46, 47 and 50.

## Existing implementation

- One screen, `LocationSelector`, is used everywhere an area is chosen: the first screen without an area, onboarding step 2, and the sheet of Discover, Search and Settings.
- There are three areas: Coacalco, Tultitlán and Mexico City. They have a name but no coordinates.
- About says: "Mireqo does not use your phone's location." The selector says: "No account or location permission needed."
- Onboarding left this feature for later (its Q01). The user asked for this plan on 2026-12-29.

## Behavior

`Use My Location` stands above the list, with one line under it: "Finds the area you are in. Your location stays on this phone." The list stays usable the whole time.

| After the tap                              | What the person sees                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| First time                                 | The phone's own permission question. Mireqo never asks before the tap                                                    |
| Looking                                    | `Finding your area…` on the button                                                                                       |
| Inside an area                             | The area is chosen, exactly as if tapped in the list: the selector closes, or onboarding goes on                         |
| Outside every area (Q01)                   | "You're outside the areas Mireqo covers. The closest is Tultitlán, about 6 km away." with the button `Explore Tultitlán` |
| Permission denied                          | "Mireqo can't see your location. Choose an area below instead." If the phone will not ask again, also `Open Settings`    |
| Location turned off, no answer within 10 s | "We couldn't find your location. Try again, or choose an area below."                                                    |
| Chosen by hand or closed while looking     | That choice wins; a late answer changes nothing                                                                          |

- It is one lookup for each tap. Mireqo does not follow the person, and does not look again when it opens (Q02).
- An approximate location is accepted (Q03). A point that lies outside by less than its own margin of error counts as inside.
- Messages are announced to screen readers. The button is at least 48 points high and works with the largest text.

## Approach

- **Package:** `expo-location` 57.0.24, the version Expo names for SDK 57. It is the only new dependency.
- **Configuration:** its plugin in `app.json` with one iPhone text, "Mireqo uses your location to find the area you are in." The texts for "always" and for motion are left out. On Android it adds the approximate and precise permissions; nothing in the background.
- **Boundaries, not centers.** The nearest center is wrong here: Cuautepec, in the north of Mexico City, is about 11 km from the center of Coacalco and 12.5 km from the center of its own city. INEGI publishes the official boundaries, free to reuse with credit.
- **The comparison runs on the phone** with simplified boundaries in the app: one file, at most 20 KB, made by a script that is kept in the repository. Nothing about the location is stored, logged or sent to Mireqo's server.
- **Code:** `domain/area-finder` (pure: point in, area or closest area out), `data/device-location` (permission, lookup, time limit; the only file that knows `expo-location`), and the button and messages in `LocationSelector`.
- **About:** the privacy text changes (Q04) and INEGI is credited.
- Backend, contracts, database and worker do not change.

Rejected:

- Boundaries from the server, in `/v1/areas`. It would need a migration and a change of the contract, and every start would load them. It becomes better when areas change without an app update.
- The phone's own place names (reverse geocoding). It sends the location to Apple or Google, and names would have to match ours.

## Not included

City search and recent areas (little use with three areas), distance to events and a distance filter (events have no coordinates), new areas, following the person, and location in the background.

## Acceptance criteria

| ID   | Criterion                                                                                                                    |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Known places give the right area: the three centers, Cuautepec, and both separate parts of Tultitlán                         |
| AC02 | Outside places name the closest area by its boundary, with a rounded distance, and change nothing until the button is tapped |
| AC03 | The permission question appears only after the tap, and only for use while the app is open                                   |
| AC04 | Denied, denied for good, location off and no answer each show their message, and the list still works                        |
| AC05 | It works in the first screen, onboarding, Discover, Search and Settings; saved events and interests stay as they are         |
| AC06 | A choice by hand, closing, or a second tap while looking never ends in the wrong area                                        |
| AC07 | No coordinates are stored, logged or sent; About says what really happens and credits INEGI                                  |
| AC08 | The built apps ask for no other new permission: no "always", motion or background                                            |
| AC09 | A person who never taps the button notices no change, and the full check passes                                              |

## Risks

- **Neighbors with an approximate location.** Coacalco and Tultitlán are a few kilometers wide and touch each other, and an approximate location can be off by as much. The person sees the area and can change it, but the first guess may be the neighbor.
- **Simplified boundaries** are off by some meters near a border. The script reports the largest error.
- **Android phones without Google services** may not answer; the time limit covers that.
- **Real events** may bring other areas. Each needs its boundary added with the script.

## Verification

- **Implementer:** unit tests for the boundaries and the time limit, screen tests with a fake phone for every row of the behavior table, one full check, and one development build for each platform.
- **Tester:** the same criteria independently, with places of their own choosing taken from a source other than the boundary file.
- **Coordinator:** the new development builds on the existing iPhone 17 simulator and `Medium_Phone`, one at a time, with simulated places. Mireqo's data is backed up; the simulated place, Mireqo's permission and the phone's settings are put back.
- A real phone is not available, so the real accuracy stays unverified.
