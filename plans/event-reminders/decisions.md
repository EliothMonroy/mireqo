# Event reminders decisions

On 2026-12-26 the user approved the plan and the recommended answer to all three questions ("yes please, go ahead with your suggestions").

## Confirmed user decisions

| ID  | Question                                  | Decision                                                                                                                            | Alternative not chosen                                                          |
| --- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Q01 | How do people find reminders?             | Off at first, with one card in Saved that offers them, plus Settings                                                                | Only in Settings, where many people would not find them                         |
| Q02 | One reminder time, or one for each event? | One for all saved events. The specs make the choice for each event optional                                                         | Also a choice in Event Details; more screens, storage and tests                 |
| Q03 | Which times are offered?                  | `1 day before` (default), `On the day` and `2 hours before`. Android may deliver an hour late, so `1 hour before` could be too late | Add `1 hour before` and send people to Android's settings to allow exact alarms |

Reminders are optional in the specs and are not in the MVP list (high-level section 18), so they needed this approval. The approval covers the `expo-notifications` dependency and asking for the notification permission.

## Planner proposals

| ID  | Proposal                                            | Reason                                                                                     |
| --- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| D01 | Reminders stay on the phone                         | The information is already there, it works offline, and no account or token is needed      |
| D02 | The text gives the date and time, not "tomorrow"    | It stays true when the phone delivers it late                                              |
| D03 | Demonstration events are marked in the reminder     | A reminder for an event that does not exist must not look real                             |
| D04 | `Not now` is stored as Off                          | Whether a choice exists already tells if the card was answered; no second value is needed  |
| D05 | Turning reminders on again starts at `1 day before` | Follows from storing one value                                                             |
| D06 | Near saved events are refreshed when the app opens  | Otherwise a cancelled event would still be announced to someone who uses the app every day |

Added by the implementer (proposals for details the plan did not settle):

| ID  | Proposal                                                                                                                                                                                                                                        | Reason                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| D07 | A refused `Turn on` or switch still stores `1 day before`: reminders stay On, with the refusal explained. The card does not return; Saved shows the explanation with `Open phone settings` until the screen is recreated or permission is given | The choice is what the person asked for, and permission given later schedules without another tap       |
| D08 | Where the phone has never been asked (a choice restored onto a new installation), Settings offers `Allow notifications` instead of `Open phone settings`                                                                                        | iOS has no notification settings for an app that never asked, and asking still happens only after a tap |
| D09 | A reminder that is due but not yet delivered is left scheduled                                                                                                                                                                                  | Android may deliver late; opening the app must not remove it                                            |
| D10 | The card counts only upcoming, dated events that are not cancelled or postponed                                                                                                                                                                 | Nothing else can get a reminder                                                                         |
| D11 | The hour between refreshes of near events is kept in memory                                                                                                                                                                                     | The plan adds only one stored value; a new launch refreshes again                                       |
| D12 | A phone that would still show its question, also after a first refusal on Android, gets `Allow notifications`; only a lasting refusal gets `Open phone settings`                                                                                | Android reports a refusal even when it never asked (tester's F1), and asking is one tap shorter         |

User direction for devices: use only the existing iPhone 17 simulator on the latest iOS version and the existing `Medium_Phone` emulator, and create none without approval.
