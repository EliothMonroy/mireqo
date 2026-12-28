# Tasks

- Base: `main` at `6771e47`
- Branch: `codex/slop-app-fixes`
- Worktree: `.worktrees/slop-app-fixes`

Status is Open, Done or Skipped (with the reason).

| ID                | Outcome                                                                                                  | Status |
| ----------------- | -------------------------------------------------------------------------------------------------------- | ------ |
| sweep-dup-app!1   | Bug: Saved and Event Details turn on the pull spinner from code, which moves the page down on iPhone     | Done   |
| mob-details!1     | Bug: Removing a saved event while offline makes the open details page disappear                          | Done   |
| mob-details!5     | Bug: Each first open of an event says details were not downloaded while they are loading                 | Done   |
| sweep-bugs-app!1  | Bug: Saving an event before its details arrive leaves only the summary in the saved copy                 | Done   |
| mob-ui-b!1        | Bug: One failed save shows the same error above every event card                                         | Done   |
| sweep-bugs-app!4  | Bug: Going to Discover while an event list is open adds a second Discover on top                         | Done   |
| sweep-bugs-app!2  | Bug: Saving an event again from a list can keep its old date and place                                   | Done   |
| sweep-bugs-app!8  | Bug: On iPhone a reminder tap opens its event behind an open sheet                                       | Done   |
| mob-details!3     | Bug: An event that was never saved is called 'your saved event' when it is gone from the catalog         | Done   |
| mob-discover!1    | Bug: A failed refresh of an empty list says earlier events are shown, and Search shows the failure twice | Done   |
| mob-details!4     | Bug: The summary of an unsaved event can disappear after five minutes on the screen                      | Done   |
| sweep-bugs-app!6  | Bug: 'Today' can stay on yesterday when the phone clock is ahead of the server at midnight               | Done   |
| sweep-bugs-app!7  | Bug: Internal error text can be shown to the person                                                      | Done   |
| probe-4!2         | Bug: One unreadable saved row hides all saved events, and Retry loading cannot help                      | Done   |
| sweep-bugs-app!10 | Bug: The main card in Event Details is read as a disabled control by screen readers                      | Done   |
| mob-data-c!3      | Bug: A details refresh forgets a removal that could not be stored and hides its error                    | Done   |
| mob-data-c!1      | Bug: After the phone clock is set back, refreshed details are dropped without a message                  | Done   |
| sweep-dup-app!6   | Bug: An error while loading areas is not announced on Android                                            | Done   |
| probe-6!3         | Bug: Refresh times on Event Details use another date format than the rest of the page                    | Done   |
| mob-details!6     | Bug: 'Show more' can do nothing when the description already fits                                        | Done   |
| mob-settings!1    | Bug: Settings says 'None chosen' when the stored interests could not be read                             | Done   |
| probe-4!3         | Bug: The save button says it is loading after loading has failed                                         | Done   |
| mob-ui-b!3        | Bug: An event image that failed once is not tried again while its card stays on screen                   | Done   |
| mob-ui-a!2        | Bug: The filter calendar builds about 30 date formatters on every draw                                   | Done   |
| mob-shell!1       | Bug: An area chosen while the stored area is being read again is lost and the sheet closes               | Done   |
| mob-ui-b!4        | Bug: Saved uses the 'Loading event details' placeholder while its list loads                             | Done   |
| mob-saved#10      | Saved tracks its pull spinner by hand                                                                    | Done   |
| probe-4#2         | Settings shows reminders as changed when nothing was changed                                             | Done   |
| probe-4#5         | Every refused request is shown as a changed demo catalog                                                 | Done   |
| probe-4#7         | A failed background write is reported as a lost user change                                              | Done   |
| probe-4#8         | Open phone settings shows nothing when it fails                                                          | Done   |

## Found by the tester

See [testing.md](testing.md).

| ID          | Outcome                                                                                                | Status |
| ----------- | ------------------------------------------------------------------------------------------------------ | ------ |
| D01         | On Android a refresh button loses its name for screen readers                                          | Done   |
| D02         | Event Details shows the old date after the event was saved from a newer list, also with cached details | Done   |
| D03         | A failed save of an unreadable event hides it and removes its reminder                                 | Done   |
| D04         | "End time not provided" is shown while the details load                                                | Done   |
| Observation | A failed save, retried after its details arrived, stores only the summary                              | Done   |
