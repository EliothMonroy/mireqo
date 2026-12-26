# Settings decisions

The user approved the plan and the recommended answer to all three questions on 2026-12-25 ("yes please, go ahead with your three suggestions").

## Confirmed user decisions

| ID  | Question                                                          | Decision                                                                         | Alternative not chosen                                   |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Q01 | Does Discover keep its interests button once Settings has a row?  | Keep it. It explains Recommended For You where the section appears               | Show it only while no interests are chosen, or remove it |
| Q02 | Does Settings show Notifications now?                             | No. The group is left out until reminders are built, so that no row does nothing | Build event reminders first                              |
| Q03 | Is the privacy text in the plan right, without a contact address? | Yes. A contact is added when the user chooses a public one                       | Give an address now, or change the wording               |

The user's private email address is not used as a contact without their explicit direction.

## Planner proposals

These follow the specs and earlier decisions. They are reversible and not individually confirmed.

| ID  | Proposal                                                | Reason                                                                                       |
| --- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| D01 | The three appearances are on the Settings screen itself | One tap, and the result is visible at once. The UI spec's `Theme System >` row is an example |
| D02 | Description, privacy and version share one About screen | Each is short                                                                                |
| D03 | Settings is not behind the area gate                    | Appearance and About do not need an area                                                     |
| D04 | An unreadable appearance falls back to the phone's      | It is the behavior before this feature                                                       |
| D05 | Appearance stays on the phone                           | Agreed architecture; there are no accounts                                                   |

User direction for devices: use only the existing iPhone 17 simulator on the latest iOS version and the existing `Medium_Phone` emulator, and create none without approval.
