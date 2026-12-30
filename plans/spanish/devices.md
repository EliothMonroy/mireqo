# Spanish on devices

By the coordinator on 2026-12-29 with new development builds on the existing devices, the real local API and the Spanish demo events. The language was set for Mireqo alone.

## iPhone 17 simulator, iOS 27.3

| Case                     | Result                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every screen             | Discover, area, event, lists, Search, filters, calendar, Saved, Settings, Interests and About were opened, and every text and label that VoiceOver gets was read out by a test tool. No English after the fixes below |
| Formats                  | `1 ene 2027 · 12:00 p.m.`, `29 dic 2026, 4:14 p.m.`, `Desde $90`, `Diciembre de 2026`                                                                                                                                 |
| Reminder                 | Spanish, English, Spanish: the one waiting reminder had the new language after each opening, with the same time and no double                                                                                         |
| English                  | Discover, Search and Settings as before, also `Discover, tab, 1 of 4` and `radio button, checked`                                                                                                                     |
| Stored data              | Area, interests, saved events, recent searches and reminders stayed through each change                                                                                                                               |
| Largest text             | Nothing is cut off after the fixes below                                                                                                                                                                              |
| Location question        | Works. It was in English, because iOS draws it in the language of the phone, which stayed English. The Spanish sentence is in the built app, but was not seen                                                         |
| Language set in Settings | Not tried by hand; the value that Settings stores was set instead, and Mireqo opened in Spanish                                                                                                                       |

Found here and fixed:

- The tab "Configuración" was cut off.
- iOS wrote "4:06 pm" instead of "4:06 p.m.".
- VoiceOver got "radio button, checked", "checkbox" and "busy" in English.
- With the largest text, "Pasados" on Saved ran off the screen, "Cerrar" on the area sheet touched the name, and "Guardados", "Recientes", "Atrás", "Compartir" and "cambio" were broken inside the word.

Afterwards the stored data was identical to the backup, the text size and permission were put back, and the new development build stays installed.

## Medium_Phone, Android emulator

The person using it had set the text size to 1.3, so that is the normal size here; the largest is 2.0.

| Case                | Result                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Every screen        | Discover, area, event, Search, filters, calendar, results, no results, Saved, Settings, Interests and About were opened and their texts and labels read out by `pnpm android:ui`. No English     |
| Formats             | `2 ene 2027 · 12:00 p.m. (hora de la Ciudad de México)`, `29 dic 2026, 5:56 p.m.`, `$150`, `$100–$250`, `Diciembre de 2026`                                                                      |
| Language while open | Spanish to English on Settings, and English to Spanish in the background with the filters open: Mireqo started again on Discover, wholly in the new language                                     |
| Reminder            | The one waiting reminder had the new language after each change, with the same time and no double. The name of the notification category changed too                                             |
| English             | Discover, Saved, Settings and the filters as before, with `MXN 100–MXN 250` and `12:00 PM`                                                                                                       |
| Stored data         | Area, saved events, the recent search and the reminder setting stayed through each change                                                                                                        |
| Largest text        | Discover, area, event, Search, filters, Saved, Settings and About fit, and the four tab names are whole. Interests was looked at only at 1.3. The hint in the search field is clipped, see below |
| Permission question | "Allow Mireqo to send you notifications?" came in English, the language of the whole phone, as on the iPhone                                                                                     |

Nothing had to be fixed for Android. Two faults were seen that are older than this change; both also appear with the code of `main` (`16129c4`) on the same build, and neither was changed here:

- **Back pressed while a page slides in leaves an empty screen.** Settings, Interests, then the system's Back 0.2 seconds after the tap: the screen stays empty, also after another Back and after opening Mireqo again from its icon. Closing the app helps. With 0.5 seconds or more it works, and the page's own button always worked.
- **The hint in the search field wraps and is clipped with the largest text**, in English as in Spanish.

Afterwards Mireqo's stored data was identical to the backup, and the text size (1.3), language, permissions and forwarded ports were put back. The new development build stays installed.

## Medium_Phone at a width of 320

On 2026-12-30, for R1 of the first review and D06, with a display density of 540, which makes the screen 320 wide, and the largest text (2.0), in Spanish.

Opened: Welcome, the choice of area and of interests on a first launch, Discover, the area sheet, a list, an event, Search, the filters with the calendar, Saved without events, Settings, Interests and About. Nothing is cut off or covered except the search hint named above. The four tab names are whole at their new size, 10.

- **Fixed:** "Compartir" on the event page was broken inside the word. With large text the two buttons at the top now stand one above the other when they do not fit side by side. Looked at with widths of 320, 360 and 411 at the largest text, and 320 and 411 with normal text (1.0), where they stay side by side in both languages.
- **Stays:** "Recordatorios" in Settings is broken over two lines, and can be read.

Afterwards all settings of the emulator were compared with those from before and were the same, as was Mireqo's database. The emulator was closed, as it had been found.

After this look, the smallest width of these two buttons was changed once more (T5 of the tester), so that they also stand one above the other at medium text sizes on a screen 320 wide. That was calculated and not looked at again. It changes nothing at the sizes looked at here.
