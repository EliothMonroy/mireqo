# App icon decisions

On 2026-12-26 the user asked for this plan, based on the existing logo, and approved it with the recommended answers ("yes please, go ahead with your three suggestions"). The approval covers building, merging and updating Mireqo on the existing `Medium_Phone`.

## Confirmed user decisions

| ID  | Question                                                  | Decision                                                                                                 | Alternative                                                                     |
| --- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Q01 | Which icon for people who use dark icons on their iPhone? | The dark version from the brand files                                                                    | Terracotta everywhere; iOS then darkens it by its own rules                     |
| Q02 | Also show the logo on the iPhone's launch screen?         | Not in this change. It needs another package (`expo-splash-screen`), and the launch screen is only brief | Add it now, in the same rebuild, with the brand's light and dark launch artwork |

## Planner proposals

| ID  | Proposal                                  | Reason                                                |
| --- | ----------------------------------------- | ----------------------------------------------------- |
| D01 | Use the files in `assets/brand/` directly | One approved source, as the brand guide asks          |
| D02 | No separate tinted iPhone icon            | iOS makes one, and the brand files do not include one |

User direction for devices (2026-12-26): use only the existing iPhone 17 simulator and the existing `Medium_Phone` emulator, one of each. Run `Medium_Phone` itself, not a second copy. Delete temporary copies and unused files.
