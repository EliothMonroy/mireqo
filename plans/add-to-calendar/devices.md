# Add to calendar on the devices

Run on 2026-12-30 with one new development build for each platform, on the existing `Medium_Phone` and iPhone 17 simulator (iOS 27).

## iPhone: the whole way, up to the saved entry

Entries were saved in the iPhone's own window and then read from its calendar database.

| Event                               | Saved entry                                                                                                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Known start and end                 | Both instants right, zone `America/Mexico_City`, place, demo line and link                                                                                              |
| Unknown end                         | End equal to the start, "End time not provided" in the notes                                                                                                            |
| Only a date (9 January, by a proxy) | One whole day, 9 January, "Time to be announced" in the notes                                                                                                           |
| The first and third, on Tokyo time  | The same instants and the same day. The app was in Spanish, with "Demostración · " in the title, which is now "Demo · ", and showed "31 dic, 6:30 a.m." for its refresh |

The demo events of these days have none with only a date that is still to come, so a small proxy in front of the API changed one.

- No permission question. The four texts are in the built app, also in Spanish.
- Cancel returns to the page, and the button opens the window again. A double tap opens one window.
- A filled-in window cannot be swiped down; only its own buttons close it (five attempts).
- Dark with the largest text: the button wraps and is complete.

## Android: up to the calendar app

- The built app has no calendar permission (`aapt2 dump permissions`, and the installed package).
- One window after two quick taps. It opens within Mireqo's own task, and one Back returns to the page. It opens again afterwards.
- After the display size is changed behind the calendar, Android makes Mireqo's window again and the package loses its answer. The button still opens the calendar afterwards. With the first version of the lock it did nothing. This run came after the fix of F1; the others came before it, and it changed only the lock, the rule for the venue and two Spanish texts.
- Without a calendar app: "This action could not be opened. Please try again."
- Dark, 320 wide, text size 2.0: complete.

**Not seen: a filled-in or saved entry on Android.** The emulator's only calendar, Google's, asks for a Google account before it shows anything, and no account was used. What is known instead: the values Mireqo passes (unit tests), what the package puts into the request (its source), and how one open-source calendar, Etar, reads them (its source). Other calendars can read a whole day differently, so the day of an event with only a date is unconfirmed on Android.

Also not tried: a real phone, other calendar apps, and iOS 16 to 26.

## Put back

Android: all settings and Mireqo's data are identical to before, and the calendar app's data is cleared, as it had never been opened. iPhone: the five test entries are deleted, the calendar has its 60 items again, Mireqo's data, appearance and text size are as before, and the test runner is removed. The iPhone keeps the new development build. The emulator starts from its old snapshot, so it still has the build from before.
