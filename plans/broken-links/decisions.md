# Broken links decisions

On 2026-12-29 the user chose this work ("yes" to "Shall I start with option 1, the page for broken links?"). The option was described as a Mireqo page with a button to Discover, small and without new packages.

| ID  | Decision                                                                                  | Reason                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 | `Go to Discover` always goes to Discover, not one page back                               | The label says so. The phone's Back still returns to the previous screen                                                                                                                                         |
| D02 | `Continue` before onboarding has ended                                                    | There is no Discover yet, and a button should say what it does                                                                                                                                                   |
| D03 | Turn off Expo Router's list of pages                                                      | It is a tool for developers. Without this, the link `mireqo:///_sitemap` would still close a release build                                                                                                       |
| D04 | The page does not show the address                                                        | It would not help a person, and a link from outside could put any text on Mireqo's screen                                                                                                                        |
| D05 | The shared `useOpenDiscover` replaces the open screen when there are no tabs              | It added Discover on top, so a cold start with a broken link left the broken page behind it. Reminders use the same function: a tap after a start from an event link no longer leaves that event behind Discover |
| D06 | A cold start on the address of a list (`mireqo:///events`) keeps the list behind Discover | As before. Mireqo never shares or opens such a link                                                                                                                                                              |

## Known limits

- An open sheet stays over the page, as it does over an event link today.
- A new person who opens a broken link over an event returns to that event with `Continue`, and from there to Welcome.
- After a start from links to two events, a tapped reminder leaves one of them behind Discover. Before, both stayed.
