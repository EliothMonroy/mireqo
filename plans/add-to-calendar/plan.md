# Add to calendar plan

Status: approved on 2026-12-30 (Q01 to Q04 in [decisions.md](decisions.md)). Tasks are in [tasks.md](tasks.md).

## Goal

From the event page, a person puts an event into the calendar of their phone, next to their other plans, without typing it.

References: high-level-spec section 20 (Calendar Integration, a possible later feature), feature-spec Spec 3 (Event Details). The user asked for this plan on 2026-12-30. The specs get a short section when it is built.

## Existing implementation

- The event page has the actions Back, Share event, Save, View location and, for some events, a link.
- An event has an exact start, or only a date, or no announced date. Its end, address and link can be unknown.
- Reminders are Mireqo's own notifications for saved events. They follow a changed date; they stay as they are.
- All events are imagined demo events today.

## Behavior

The button `Add to calendar` ("Agregar al calendario") stands under the date and end of the event. Below it: "Opens your phone's calendar. If the event changes later, it does not change there."

A tap opens the phone's own window for a new event, already filled in. The person looks at it, picks a calendar, changes what they want, and saves or cancels there. Mireqo asks for no permission and cannot read the calendar (Q01).

| In the calendar | What Mireqo fills in                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Title           | The title of the event, with "Demo · " before it while events are imagined (Q04)                                                |
| Start and end   | The real instants, in the time zone of the event. Without a known end, see Q02                                                  |
| Only a date     | An entry for the whole day (Q03)                                                                                                |
| Place           | Venue, address and area, as far as they are known                                                                               |
| Notes           | That it is a demo event, what is not known ("End time not provided", "Time to be announced"), and the link of the event, if any |

- **No button** when the event has no announced date, is cancelled or postponed, or has passed. Also not while its details are still loading, because the end and address would be missing.
- **Offline** it works with the last known information, like the rest of the page.
- **Afterwards** the person is back on the event page. Mireqo says nothing, because Android does not tell what the person did. The button stays, so an event can be added twice.
- **If no window opens**, for example without a calendar app: "This action could not be opened. Please try again.", the message the page already has.

## Approach

- **Package:** `expo-calendar` 57.0.7, the version Expo names for SDK 57. It is the only new dependency, and only `createEventInCalendarAsync` from `expo-calendar/legacy` is used. In version 57 the newer interface has no such window without permission.
- **Permissions, read in the code of the package:** the window needs none on Android, and none on iOS 17 and newer. But Expo adds "read calendar" and "change calendar" to every Android app that contains the package, also when it is not in `app.json`. Mireqo blocks both, and a check of the built app proves it.
- **iPhones with iOS 16** would need the permission for the whole calendar. The button does not appear there (D02).
- **Code:** `domain/calendar-entry` (pure: event in, entry or nothing out), `data/device-calendar` (the only file that knows `expo-calendar`), the button on the event page, texts in both languages.
- **About:** "Directions, event links and sharing open other apps or websites" becomes "Directions, event links, sharing and Add to calendar open other apps or websites".
- Backend, contracts, database and worker do not change. It is a native change: a new development build for each platform, made by the coordinator.

Rejected:

- A calendar file (`.ics`) through the share window. More steps, and Android has no common way to open one.
- A link to the website of Google Calendar. It needs an account and leaves out other calendars.

## Not included

Adding from a card or from Saved, adding several events, changing or removing an entry later, knowing whether an event was already added, and alerts chosen by Mireqo.

## Acceptance criteria

| ID   | Criterion                                                                                                            |
| ---- | -------------------------------------------------------------------------------------------------------------------- |
| AC01 | The window opens with the right title, start, end, place and notes, and saving creates the entry, on Android and iOS |
| AC02 | The time is right when the phone is in another time zone than the event                                              |
| AC03 | An event with only a date fills exactly that day, also when the phone is east or west of Mexico City                 |
| AC04 | Unknown end, time, address and link are never invented; the notes say what is not known                              |
| AC05 | The button is missing exactly in the cases named above                                                               |
| AC06 | Cancel, swipe down and Back return to the event page, which still works; two quick taps open one window              |
| AC07 | No permission question appears, and the built Android app has no calendar permission                                 |
| AC08 | It works in English and Spanish, with a screen reader's label, in dark mode and with the largest text, also 320 wide |
| AC09 | The rest of the event page is as before, and the full check and `expo install --check` pass                          |

## Risks

- **The whole day.** Android wants midnight in UTC, the iPhone the local day. It is the likeliest place for an entry on the wrong day, so AC03 has its own tests and a look on both devices.
- **Calendar apps differ.** Each Android calendar decides what it does with the values, for example with an end equal to the start. Only the one on the emulator can be tried.
- **App Store.** The package contains code for the whole calendar and for the iPhone's reminders, so Apple can ask for a text for each, although Mireqo never asks. The built app gets honest texts for both. This only shows at the first upload to the store.
- **Real events** will drop "Demo · " by themselves, because it depends on the mark that each event has.

## Verification

- **Implementer:** unit tests for the entry (every kind of schedule, unknown values, phones in other time zones), screen tests with a fake calendar, one full check, one build for each platform.
- **Tester:** the same criteria independently, and the permissions in the built apps.
- **Coordinator:** the existing iPhone 17 simulator and `Medium_Phone`, one at a time, asked for before use. Test entries are deleted from the calendars, and Mireqo's data and the phones' settings are put back.
- A real phone and other calendar apps stay unverified.
