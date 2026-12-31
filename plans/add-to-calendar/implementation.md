# Add to calendar implementation

Implemented on 2026-12-30 in `.worktrees/add-to-calendar`, on `main` at `67650c4`.

## What changed

- `domain/calendar-entry`: a snapshot, the time and the safe link in; the entry out, or null when the event is not scheduled, not dated or has passed.
- `data/device-calendar`: `hasCalendarWindow` (Android, iOS 17 and newer) and `openCalendarWindow`, the only use of `expo-calendar`. A second tap within a second does nothing.
- The event page: the button and its line, below the date and end. A failure uses the message that the page already had.
- Texts in both languages, About, specs, architecture. `backlog_ideas.md` loses the entry.
- `expo-calendar` 57.0.7. `app.json` blocks its two Android permissions and gives the iPhone honest texts, in Spanish in `locales/es.json`.

## Choices made on the way

- "End time not provided" is also in the notes when only the summary of an event is known, because Mireqo does not know the end then either.
- The place leaves out the venue or area when the address already names it, as in the demo events. It would be there twice.
- A whole day on Android goes from midnight to the next midnight in UTC, with the zone UTC (see R1 below).

## After the first test

- **The dead button (F1) is fixed.** The lock against a second tap lasts one second and no longer waits for the phone's answer. Seen on `Medium_Phone`: with a lock that waits, the button does nothing after the display size was changed behind the calendar; with the fix, it opens the calendar.
- A venue is left out only when the address has it between commas (F2).
- The title in Spanish is "Demo · " too, as the user agreed (F5), and the line says "ahí no se actualiza" (F4).
- The two passages in the specs moved to fitting places (F6).
- Left as they are: "Sin hora de cierre", an approved text of the event page, and the area named in both languages for Mexico City, as on the page (F3).

## After the first review

- **R1 is fixed.** The whole day for Android now names its zone, UTC. The first version left it out, and this record wrongly said that Etar reads that as one right day. Etar, an open-source calendar that grew out of Android's own, takes the phone's zone then: 9 January would become 8 and 9 January in Mexico. With the zone, its source gives 9 January.
- Still unconfirmed: the day in a real Android calendar. Older ones ignore the zone (Etar before November 2022, LineageOS 17.1), so they would begin the day before in Mexico.

## Checks

The full `pnpm run check` passes on the state `ae6971222b1dc3feaa383440a59a896ffbd5bed5`. `expo install --check` passed with the same packages. The devices are in [devices.md](devices.md).
