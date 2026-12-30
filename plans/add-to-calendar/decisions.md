# Add to calendar decisions

On 2026-12-30 the user asked for this plan ("yes" to "Shall I write the plan for `Add to calendar`, without building anything yet?").

## Questions for the user

All four were answered on 2026-12-30 with the recommendation: "yes" to building it that way, up to an open PR, with `Medium_Phone` and the iPhone 17 simulator for testing. Merging is asked for separately.

| ID  | Question                                          | Recommendation                                                                                                                                | Alternative                                                                                                                                        |
| --- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q01 | Who saves the entry?                              | The person, in the phone's own window. No permission, and they choose the calendar. A later change of the event does not reach their calendar | Mireqo saves it with one tap and keeps it up to date. It then needs permission to read and change the whole calendar, and is a much larger feature |
| Q02 | The end of the event is not known. What is saved? | End equal to the start, and "End time not provided" in the notes. Nothing is invented, and the person can set an end                          | Two hours, with the same note. It looks more usual in a calendar, but it is a guess                                                                |
| Q03 | Only the date is known, not the time              | An entry for the whole day, with "Time to be announced" in the notes                                                                          | No button until the time is known                                                                                                                  |
| Q04 | Mark imagined events in the title?                | Yes, "Demo · Música en el patio", because a calendar mostly shows only the title                                                              | Only in the notes. The title is cleaner, but the event looks real                                                                                  |

## Planner proposals

| ID  | Proposal                                                      | Reason                                                                                                                         |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| D01 | The button stands under the date, not beside Share at the top | It belongs to the date, and a third button at the top does not fit on narrow phones                                            |
| D02 | No button on iOS 16                                           | It would need the permission for the whole calendar, and no device here can test it. Only iPhones of 2017 and older stay on it |
| D03 | No message such as "Added"                                    | Android does not say whether the person saved                                                                                  |
| D04 | No button for postponed events                                | The date shown may no longer be true                                                                                           |

## Evidence on Android

No entry was seen in an Android calendar, because the emulator's only one wants a Google account (see [devices.md](devices.md)). The coordinator does not waive this. The pull request says it openly, and the user decides with the merge: accept it, or try it first on a phone or with an account of their own.

User direction for devices: use only the existing iPhone 17 simulator and the existing `Medium_Phone` emulator, and create none without approval.
