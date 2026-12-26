# Event reminders plan

Status: approved by the user on 2026-12-26. Product choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Goal

A person can ask to be reminded of the events they saved. The phone shows the reminder, also without a connection and with Mireqo closed. Nothing else ever sends a notification.

Spec references: feature spec 8 (Settings) and 9 (Event Reminders); high-level sections 12 and 13; UI spec sections 53, 56, 57 and 68.

## Existing implementation

- Saved events and their last-known date, venue and status are on the phone (`data/saved-store`). That is all a reminder needs, so the server is not involved.
- Settings has groups for Discovery, Appearance and About. Notifications was left out until reminders exist.
- `/event?id=…` opens an event from outside the app and goes back to a sensible screen, also before onboarding.
- Saved events are refreshed only when a person pulls down in Saved or opens the event.

## Behavior

**Turning them on.** Reminders are off at first. They can be turned on in two places:

- Settings has a Notifications group with `Event reminders` (On or Off) and, while on, the time to be reminded.
- Saved shows one card while there is an upcoming saved event and the person has never chosen: `Want a reminder before your saved events?` with `Turn on` and `Not now`. After either answer it never returns.

The phone's permission question appears only after one of these taps, never at launch or during onboarding.

**When a reminder comes.** One choice applies to all saved events:

| Choice                   | Event with a start time                         | Event with only a date    |
| ------------------------ | ----------------------------------------------- | ------------------------- |
| `1 day before` (default) | 24 hours before                                 | 9:00 AM on the day before |
| `On the day`             | 9:00 AM, or 2 hours before when that is earlier | 9:00 AM                   |
| `2 hours before`         | 2 hours before                                  | 9:00 AM on the day        |

Times are the event's local time, not the phone's. An event without an announced date gets no reminder until it has one. If the chosen moment has already passed when an event is saved, that event gets no reminder.

**What it says.** The title is the event's name. The text gives the day, the time and the venue, for example `Saturday, Jan 3 · 8:00 PM (Mexico City time) · Foro Sol`. It never says "tomorrow" or "in 2 hours", because Android may deliver it late. While events are demonstrations, the text starts with `Demonstration event`.

**Tapping it** opens that event, also when Mireqo was closed. Back goes to Discover.

**Changes.**

- Saving, removing, turning reminders off or choosing another time updates the scheduled reminders at once.
- A cancelled or postponed event gets no reminder. A new date moves it.
- The phone only knows about a change after Mireqo has read it. So when the app opens, it refreshes the saved events that start in the next 7 days, at most once an hour. If the app stays closed, a reminder uses the last-known information.

**Permission refused, or removed later.** Settings says that the phone does not allow notifications and offers `Open phone settings`. When the person returns with permission given, reminders are scheduled.

**Failures.** A choice that cannot be saved shows the existing kind of message with a retry. If scheduling fails, Settings says so and the next opening tries again.

## Approach

- One new dependency: `expo-notifications` 57.0.26, Expo's own package for SDK 57. Only notifications scheduled on the phone are used: no push, tokens, account or server.
- A pure function in `domain` works out the wanted reminders from the saved events, the choice and the clock. One operation in `data` compares them with the scheduled ones and changes only the difference. It runs at launch, on return to the app, and after every change, one run at a time.
- The choice is one more row in `mireqo_preferences`. No table or migration is added.

| Area                               | Change                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| Backend, contracts, database, jobs | None                                                                                |
| `domain`, `data`                   | Reminder rules, scheduling, the stored choice, and a shared refresh of saved events |
| `features/settings`, `saved`       | The Notifications group and the card                                                |
| `bootstrap`, `app`                 | Starting the scheduling, and opening an event from a tapped reminder                |
| `app.json`                         | Android notification icon and color, and removal of the unused iOS push capability  |
| About                              | New privacy text                                                                    |
| Documents                          | `architecture.md`, `build.md`, `changelog.md` and these records                     |

**Privacy text to add:** `If you turn on reminders, they are scheduled on this phone and can show an event's name on your lock screen. While they are on, Mireqo also updates the saved events that start soon when you open it.`

**Native build:** needed once for each platform, made by the coordinator, one after the other. Mireqo is then updated in place on the existing devices.

## Risks

- **Android can be late.** Without the extra "Alarms & reminders" permission, Android 12 and later may deliver up to an hour late, and later in battery saver ([Android documentation](https://developer.android.com/develop/background-work/services/alarms/schedule)). This plan does not ask for that permission, so it leaves out the spec's `1 hour before`.
- **iOS keeps a limited number** of scheduled notifications for each app, commonly given as 64. I could not confirm it in Apple's pages. The app schedules the 50 soonest and adds more when it is opened.
- **Push parts come along.** Expo adds an iOS push capability to any project with this package, and Android gets Firebase's messaging library. The capability is removed, because free Apple accounts cannot sign it. The Android build is checked to confirm that Firebase stays inactive.
- Android drops scheduled alarms when a person force-stops an app; opening Mireqo restores them.
- iOS asks for permission only once for each installation, so the refused case is hard to repeat on the shared iPhone.

## Acceptance criteria

| ID   | Criterion                                                                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Nobody is asked for permission before they turn reminders on, and no notification exists other than saved-event reminders   |
| AC02 | Reminders can be turned on, changed and turned off in Settings, and the choice survives a restart                           |
| AC03 | The card in Saved appears once under its conditions and never after an answer                                               |
| AC04 | Each choice gives the times in the table, for exact, date-only and unannounced schedules, whatever the phone's time zone is |
| AC05 | Saving, removing and changing leave exactly one reminder for each eligible event, also after fast repeated taps             |
| AC06 | Cancelled, postponed and past events get no reminder; a changed date moves it after a refresh                               |
| AC07 | A reminder names the event, its day, time and venue, and marks demonstration events                                         |
| AC08 | A tap opens the event with the app open, in the background and closed, and Back works                                       |
| AC09 | Refused or removed permission is explained with a way to the phone's settings, and recovers                                 |
| AC10 | Reminders still arrive after the phone restarts (Android) and without a connection                                          |
| AC11 | Screen reader labels, 48-point targets, dark mode and the largest text work on the new parts                                |
| AC12 | The privacy text matches the behavior, and existing data and screens are unchanged                                          |

## Not included

A different reminder for each event, exact alarms, push notifications, notices about changed events, promotional messages, calendar entries, and refreshing while Mireqo is closed.

## Verification

Unit tests for the rules with fixed clocks and time zones, store and screen tests with a fake scheduler, `CI=true mise exec -- pnpm run check`, and an independent tester. The coordinator then runs Android and iOS with real reminders set a few minutes ahead.

Android uses the existing `Medium_Phone`, and a temporary read-only copy for the refused permission and the restart. iOS uses the existing iPhone 17 simulator, with Mireqo's data backed up and restored, after agreeing its use with the other projects.
