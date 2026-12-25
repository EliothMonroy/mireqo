# Keep browsing position decisions

The owner approved both fixes on 2026-12-25. The choices below are the planner's simplest interpretations. None has been individually confirmed, and all are reversible.

| ID  | Decision                                                                                      | Reason                                                                                                 |
| --- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| D01 | Reload as many events as were loaded, instead of skipping the new context after a short pause | Times and "today" stay right, and it also covers long pauses, midnight and manual refresh              |
| D02 | A manual refresh keeps the loaded pages too                                                   | It uses the same renewal, and shortening the list is no benefit                                        |
| D03 | A passed custom date is removed with a notice, not kept or replaced by another date           | Past events are not what the person is looking for, and a silent change would be confusing             |
| D04 | A partly passed range keeps its remaining days                                                | The filter sheet already does this                                                                     |
| D05 | Rows may move when events that started meanwhile leave the list                               | An event that already started leaves the upcoming results, as before                                   |
| D06 | A range that partly passes at midnight counts as a new selection and starts with 6 events     | Its first events left the list anyway, and it is rare; keeping the size would need a second identity   |
| D07 | Reopening a selection may load the size it had earlier in the session                         | Follows from sizing by the shared cache; the list still starts at its first event                      |
| D08 | Notices wait until the header is in view, instead of `maintainVisibleContentPosition`         | That setting was tried. At the end of a list on iOS it left the rows moved by the height of the notice |
