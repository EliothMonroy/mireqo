# Interests decisions

The user approved the plan and the recommended answer to all three questions on 2026-12-25 ("yes please, go ahead with your three suggestions").

## Confirmed user decisions

| ID  | Question                                          | Decision                                                           | Alternative not chosen                                                                                          |
| --- | ------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Q01 | Which interests can people choose?                | The four categories that have events: Music, Market, Art, Outdoors | The spec's examples, such as Rock or Soccer. No event carries that information, so they would match nothing     |
| Q02 | Where does Recommended For You go on Discover?    | First, above All upcoming events                                   | Last, as in the UI spec's example order. Discover changes less, but few people would scroll to it               |
| Q03 | How do people reach the selection screen for now? | A button on Discover                                               | Build the Settings tab first. This matches the final navigation, but delays Interests and makes a larger change |

## Planner proposals

These follow the specs and earlier decisions. They are reversible and not individually confirmed.

| ID  | Proposal                                                      | Reason                                                                             |
| --- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| D01 | Date order, with no scoring                                   | Complex recommendation is out of scope, and all lists use this order               |
| D02 | No Recommended section without interests                      | The spec allows general events instead, and All upcoming events already shows them |
| D03 | Interests are fixed in the full list                          | Same rule as the other lists: what the title names is always true                  |
| D04 | Each tap is kept without a separate Save                      | Matches saving events and choosing an area                                         |
| D05 | The Music section is left out when Music is the only interest | Both sections would hold the same events                                           |
| D06 | Interests stay on the phone                                   | Agreed architecture; there are no accounts                                         |

User direction for devices: use only the existing iPhone 17 simulator on the latest iOS version and the existing `Medium_Phone` emulator, and create none without approval.
