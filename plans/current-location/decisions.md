# Current location decisions

On 2026-12-29 the user asked for this plan ("yes" to "Shall I write the plan for 'Use my current location', with those questions for you, before building anything?"). It replaces the "not now" of Q01 in [onboarding](../onboarding/decisions.md).

## Questions for the user

All four were answered on 2026-12-29 with the recommendation: "yes go for it".

| ID  | Question                                          | Recommendation                                                                                                                                                  | Alternative                                                                                                         |
| --- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Q01 | What happens to a person outside all three areas? | Say so, name the closest area with its distance, and offer it with one button. It is honest for someone 3 km away and for someone in Monterrey                  | Choose the closest area without asking when it is near, for example within 25 km. One tap less, but it can surprise |
| Q02 | Once, or follow the person?                       | Once for each tap. The area changes only when the person asks, and nothing slows down the start                                                                 | Look again each time Mireqo opens. Useful for people who move between areas, but the area could change by itself    |
| Q03 | Precise or approximate location?                  | Let the phone offer both, and accept either. Coacalco and Tultitlán are too close to each other for a good guess from an approximate location                   | Ask only for approximate. More private, but it will sometimes choose the neighbor                                   |
| Q04 | Is this new privacy text right?                   | "Mireqo uses your phone's location only when you tap Use My Location, to find the area you are in. The location is not stored and not sent to Mireqo's server." | Give other words                                                                                                    |

Q04 replaces the sentence "Mireqo does not use your phone's location." in About; the rest of that paragraph stays.

## Planner proposals

| ID  | Proposal                                          | Reason                                                                                                      |
| --- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| D01 | Compare with boundaries, not with centers         | Centers put the north of Mexico City in Coacalco                                                            |
| D02 | Keep the boundaries in the app                    | The location never has to leave the phone, and the server needs no change                                   |
| D03 | No own screen before the phone's question         | The button and the line under it explain the benefit first, as ui-spec section 47 asks, without another tap |
| D04 | The button is called `Use My Location` everywhere | The specs use two names; this one is shorter and is the one in ui-spec                                      |

## Decisions during implementation, 2026-12-29

| ID  | Decision                                                     | Reason                                                                                                                                                         |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D05 | Android looks with high accuracy, the iPhone with 100 meters | With less, Android never uses GPS. On the emulator, and on phones where Google may not use Wi-Fi and cell towers, it then finds nothing. Found on the emulator |
| D06 | A place up to 200 meters outside also counts as inside       | The simplified boundaries are up to 50 meters off, and there can be a gap between neighbors                                                                    |
| D07 | The button appears once the list of areas has loaded         | Without the list there is nothing to choose                                                                                                                    |

## Sources

- INEGI's terms allow reuse, also commercial, with credit ("Fuente: INEGI, …") and a note that the data was changed. They were read on 2026-12-29. The conditions of the exact boundary file are checked again before it is downloaded.
- What `expo-location` adds was read in the code of version 57.0.24. It has no time limit of its own.

User direction for devices: use only the existing iPhone 17 simulator and the existing `Medium_Phone` emulator, and create none without approval.
