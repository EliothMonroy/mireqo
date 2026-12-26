# Onboarding decisions

The user approved the plan and the recommended answer to all three questions on 2026-12-26 ("yes please, go ahead with your three suggestions").

## Confirmed user decisions

| ID  | Question                                       | Decision                                                                                                                                        | Alternative not chosen                                                             |
| --- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Q01 | Does the area step offer `Use My Location`?    | Not now. There are three areas to choose from, and it needs a new dependency, a phone permission and new privacy text. Plan it with real events | Build it now as a separate, larger feature                                         |
| Q02 | How does the app know that onboarding is done? | A stored area means it is done. Nothing new is stored. A person who closes the app between steps 2 and 3 is not asked for interests again       | Store a separate mark, so that the interests step comes back until it is completed |
| Q03 | Is the Welcome text in the plan right?         | Yes, with the existing market picture from the app                                                                                              | Different words, or a new picture                                                  |

Q02 differs from `architecture.md`, which lists onboarding completion as a stored value. This feature updates the document.

## Planner proposals

These follow the specs and earlier decisions. They are reversible.

| ID  | Proposal                                                         | Reason                                                                                              |
| --- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| D01 | Welcome is its own step                                          | The specs describe three steps, and Welcome works without a connection                              |
| D02 | The area step cannot be skipped                                  | Discover and Search need an area. The specs offer a skip only for interests                         |
| D03 | One button on the interests step, `Skip` or `Continue`           | The spec names both actions. With one button it is never unclear what `Skip` does with choices made |
| D04 | The existing area selector stays for failed reads and lost areas | These people are not new                                                                            |

User direction for devices: use only the existing iPhone 17 simulator on the latest iOS version and the existing `Medium_Phone` emulator, and create none without approval.
