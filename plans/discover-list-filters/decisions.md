# Discover list filters decisions

The user approved adding filters to Discover's event lists on 2026-12-24. The choices below are the planner's simplest interpretations of the specs; none has been individually confirmed, and all are reversible.

| ID  | Decision                                                                             | Reason                                                                                                  |
| --- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| D01 | The condition a list is named after is fixed in that list                            | UI spec shows `This Weekend` with an unnumbered `[Filters]`; a removable one would make the title false |
| D02 | Combining several categories is done in All events or Search, not in a category list | Follows from D01                                                                                        |
| D03 | A date chosen on Discover becomes a removable filter in the list                     | The person chose it as a filter, and may want another date without going back                           |
| D04 | Lists read the search endpoint without a query                                       | It has the same rules and order, supports every filter and returns the total                            |
| D05 | The area cannot be changed inside a list                                             | It is changed on Discover, one step back; the area is shared                                            |
| D06 | Distance, current location and maximum price stay omitted                            | Same reasons as Search                                                                                  |

User direction for devices: use only the existing iPhone 17 simulator on the latest iOS version (27.3 on this date) and create none without approval.
