# Event reminders review

## Verdict: Successful

Reviewed the change on base `490e81f` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- AC01 to AC12 have host or device evidence, except hearing the rows with a screen reader. The final state passed the full check.
- Reminders are only scheduled on the phone. There is no push token, server part, exact-alarm permission or push entitlement.
- Permission is asked only after a tap, and no refusal is a dead end.
- Nothing is scheduled or cancelled while the choice or the saved events are unread, and only Mireqo's own reminders are touched.

## Changes made in review

Made after independent testing. The tester did not repeat its run for them; they are covered by new or changed tests, the final full check and the device runs, except where noted.

| Change                                                                                                            | Reason                                                            |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| F1 fixed: whether the phone would still ask decides between `Allow notifications` and `Open phone settings` (D12) | Android reports a refusal even when it never asked                |
| F2 fixed: the switch's label includes `Loading…` or `Could not be loaded`                                         | A screen reader heard the switch as off                           |
| The `Event reminders` row shows a switch. On Android its colors differ from the row's in light and dark           | The row looked like one that opens a screen                       |
| About also says that Mireqo updates saved events that start soon                                                  | The first sentence left out the requests that reminders add       |
| On iPhone, `Open phone settings` asks for Mireqo's notification page                                              | The simulator opened only the main Settings page (see the limits) |

F3 is accepted: a native call that never returns would hold back later changes until Mireqo restarts. No such case is known.

## Device runs

By the coordinator on 2026-12-26, with development builds, on a temporary read-only copy of `Medium_Phone` (Android 17) and the existing iPhone 17 simulator (iOS 27.3).

| Check                                                                | Android | iPhone  |
| -------------------------------------------------------------------- | ------- | ------- |
| Update in place keeps the area and saved events                      | Pass    | Pass    |
| Card in Saved; no question from the phone before a tap               | Pass    | Pass    |
| Refusal explained, then recovered through the phone's settings       | Pass    | Pass¹   |
| Delivery with the app closed, with the right title, time and place   | Pass²   | Pass    |
| Delivery with the app open                                           | Pass    | Pass    |
| Delivery without a network                                           | Pass    | Not run |
| Delivery after a restart of the phone                                | Pass    | Not run |
| Tap with the app closed and in the background; Back goes to Discover | Pass    | Pass    |
| Changed start time found on opening moves the reminder               | Pass    | Pass    |
| Cancelled event loses its reminder, and gets it back when it is on   | Pass    | Not run |
| Off, or removing the event, cancels; saving again schedules          | Pass    | Not run |
| Dark mode with the largest text                                      | Pass    | Pass³   |

¹ Allowed by hand in Settings, not through the button. ² One to two minutes late, as expected without exact alarms. ³ Before the switch's final colors.

Not verified: physical devices, release builds, landscape, and VoiceOver or TalkBack by ear.

## Accepted limits

- Android may deliver up to an hour late.
- A change to an event is known only after Mireqo is opened.
- If notifications are turned off in Android's settings, the first tap on `Allow notifications` shows nothing and changes the button to `Open phone settings`. Android does not tell the two cases apart before asking.
- Turning off only the `Event reminders` channel in Android's settings gives no warning in Mireqo.
- Whether `Open phone settings` reaches Mireqo's page on an iPhone is unconfirmed: the simulator receives the request and stays on its main page, also for a system link.

## Follow-ups outside this change

- Mireqo has no app icon, so notifications show an empty or default one.
- The package's Android manifest adds launcher-badge permissions that Mireqo does not use.
