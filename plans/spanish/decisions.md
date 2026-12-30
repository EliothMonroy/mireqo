# Spanish decisions

On 2026-12-29 the user asked for this plan ("sounds good please" to "Do you want me to write the plan for Spanish?").

## Questions for the user

All four were answered on 2026-12-29 with the recommendation: "yeah build it". The user also asked to add "Add to calendar" to the ideas, which this branch does.

| ID  | Question                                        | Recommendation                                                                                                                                                                                          | Alternative                                                                                                                                                  |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q01 | "Tú" or "usted"?                                | "Tú". It fits the relaxed tone of the English texts                                                                                                                                                     | "Usted". More formal                                                                                                                                         |
| Q02 | Can people choose the language inside Mireqo?   | No. Mireqo follows the phone, and phones can set a language for one app                                                                                                                                 | A Language choice in Settings. Easier to find, and works on Android 12 and older, but it is one more setting, and the phone's own questions do not follow it |
| Q03 | In which language are the demonstration events? | Spanish, for everyone. Events are not translated, and real events in these areas would mostly be in Spanish. A person with an English phone then sees Spanish event names, as they would with real ones | Leave them English. No change on the server, but Mireqo in Spanish looks half translated until real events come                                              |
| Q04 | Is the wording in [texts.md](texts.md) right?   | As written there                                                                                                                                                                                        | Correct any line. The other texts follow the same style and can be corrected in the PR                                                                       |

## Planner proposals

| ID  | Proposal                                                    | Reason                                                                                                                                                                |
| --- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 | One Spanish, that of Mexico, for every Spanish phone        | The three areas are in Mexico                                                                                                                                         |
| D02 | English stays the language for all other phones             | It is what they have today                                                                                                                                            |
| D03 | Prices are `$150` in Spanish, and stay `MXN 150` in English | In Mexico `$` means pesos, and pesos are the only currency of the catalog; for a visitor `$` can be dollars                                                           |
| D04 | Area and category names are translated in the app           | Works for saved events and needs no change of the API                                                                                                                 |
| D05 | The website is separate work                                | It does not depend on the app and can be published by itself                                                                                                          |
| D06 | The narrowest width that counts for AC09 is 320             | After R1 of the first review. Small iPhones with Display Zoom and Android phones with a large display size have it, and people who need large text use these settings |

User direction for devices: use only the existing iPhone 17 simulator and the existing `Medium_Phone` emulator, and create none without approval.
