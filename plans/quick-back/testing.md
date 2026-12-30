# Quick Back testing

Result: **passed**. No fault found in the change.

Tested on 2026-12-30: the uncommitted changes in `.worktrees/quick-back`, base `ff77666`, state `3ea9bc3df00bcb87f94fd39cb39161b703686754`. Device: `Medium_Phone`, Android API 37, text size 1.3, real local API and Metro. The app installed on it is byte for byte the APK of this worktree.

## Requirements

| ID   | What was done                                                                 | Result                                          |
| ---- | ----------------------------------------------------------------------------- | ----------------------------------------------- |
| AC01 | Timed quick Backs on 11 journeys and in onboarding, by key and by gesture     | Passed. No empty screen                         |
| AC02 | After a quick Back the page was opened again and closed with a slow Back      | Passed each time                                |
| AC03 | The slow openings of AC02, and the page's own button after 0.8 seconds        | Passed on a list and an event                   |
| AC04 | Compared the database with the backup made before the new build was installed | Passed. Same content, first install date kept   |
| AC05 | Read the test, its log, the screenshots and the build files of the iOS run    | Passed on the coordinator's evidence, not rerun |
| AC06 | Same state as in `implementation.md`, so its full check is cited, not rerun   | Passed. `expo install --check` rerun: no fault  |

## Cause and library

- The cause in the plan agrees with the source of 4.26.0 and with the Android log of the fault. The log shows the removal cancelled and the page set to visible, without its view being added again.
- The fix resets both flags when Android cancels the animation. It is the only change in the Android stack code.
- The three other changes are as the plan says, and Mireqo uses none. For the header insets the library also passes all four values itself, so the new default values change nothing.
- In the lockfile only this library changed. The other changed lines are identifiers of `expo-router` that contain its version.

## Quick Backs on Android

A script of the tester opened a page, sent Back after a delay, and then compared the picture of the screen with the one before, read the labels, and opened the page again. It also read in Android's log if an exit animation was really cancelled, which is the moment of the fault. In onboarding the labels were read, but the pictures were not compared, and after the event links the page was not opened again.

| Journey                                                                      | Back        | Delays in seconds | Tries |
| ---------------------------------------------------------------------------- | ----------- | ----------------- | ----- |
| List, Interests, event from Search                                           | Key         | 0.05 to 0.4       | 9     |
| About; event from a list, Search, Saved (Past) and Discover                  | Key         | 0 to 0.5          | 35    |
| By link: event over Discover and over a list, About, an address with no page | Key         | 0 to 0.5          | 28    |
| About, list, event from a list and from Discover, event by link              | Gesture     | 0.05 to 0.3       | 15    |
| Dark mode: event from a list and from Saved, Interests                       | Key         | 0.05 to 0.3       | 9     |
| List, event from a list                                                      | Page button | 0.05 to 0.8       | 8     |
| Onboarding: welcome to area, area to interests, event by link                | Key         | 0.05 to 0.4       | 10    |

An animation was cancelled in 100 of these 114 tries. The others were too early or too late for it.

Also passed: two quick Backs from an event; eight quick openings and Backs in a row; two links one after the other; the filter and area sheets closed by a quick Back; a link while a sheet is open; the Home key while a page slides in. No crash in the log.

Four tries did not end on the earlier page. None was empty, and none is a fault of this change:

- Back at 0 seconds (About, event from a list) came before the page had begun to open, so it acted on the page before.
- The page's own button at 0.05 seconds (list, event) was not there yet, so the page stayed open.

A quick Back 0.05 seconds after opening a sheet also came before the sheet, and acted on the page below it.

## The implementer's script

It can say "ok" wrongly in three cases: labels are there but nothing is drawn, the page does not respond, or Back came too early or too late to cancel an animation. The tester's script checks all three, and found none of the first two. A tap that opens nothing is counted as empty, so that error is on the safe side.

## Limits

- The old version was not run again. That it fails is known from the implementer's log and the source.
- iOS: a quick Back was not tried. The only iOS change in the library is for iPad columns.
- Not tried: a physical phone, other Android versions, a tapped reminder, and a release build.
- No automated test was added, because Jest does not run this native code.
