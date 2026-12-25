# Search and filters decisions

The user approved building Search with filters on the demo catalog, with subagents implementing and the coordinator reviewing and merging. The choices below are the planner's simplest interpretations of the specs. None has been individually confirmed by the user; all are reversible.

| ID  | Decision                                                                      | Reason                                                                                                     |
| --- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| D01 | Search runs on submit; typing shows local suggestions only                    | UI specs 21 and 23 separate suggestions from submitted results                                             |
| D02 | Changing the area in Search changes the shared area                           | Feature spec 14 keeps the active location consistent                                                       |
| D03 | Distance filtering and current location are omitted                           | Feature spec 2 shows distance only when it can be calculated; events have no coordinates                   |
| D04 | Maximum price is omitted                                                      | Optional in the specs                                                                                      |
| D05 | Unknown prices match neither Free nor Paid                                    | Feature spec 13 forbids misrepresenting unknown prices                                                     |
| D06 | Results are chronological, without relevance ranking or sort options          | Dates come first in the product principles; feature spec 10 discourages extra sort options                 |
| D07 | The four existing demo categories remain                                      | The final list depends on the event source, which is still undecided                                       |
| D08 | A custom date uses a small in-app calendar                                    | Avoids a new native dependency                                                                             |
| D09 | Filters on Discover's event lists are a separate follow-up                    | Keeps this change reviewable; feature spec 2 still requires them                                           |
| D10 | Returning to the app may reload results from the first page                   | Matches Discover's event lists; keeping loaded pages across a new browsing context is a follow-up for both |
| D11 | Calendar days may be narrower than 48 points on screens under 344 points wide | Seven 48-point columns cannot fit                                                                          |

Unresolved and outside this work: the live event source, city search, and geographic coordinates.
