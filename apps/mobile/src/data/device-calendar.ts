// The only module that talks to the phone's calendar. It opens the phone's own
// window for a new entry, where the person saves or cancels. That needs no
// permission: Mireqo must not read the calendar, nor ask to. The legacy interface
// is the only one that has this window without a permission.
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import { addDays } from '../domain/calendar';
import type { CalendarEntry } from '../domain/calendar-entry';

/** Before iOS 17, the window needs the permission for the whole calendar. */
export const hasCalendarWindow = () =>
  Platform.OS !== 'ios' || Number.parseInt(Platform.Version, 10) >= 17;

function dates(time: CalendarEntry['time']) {
  if ('startsAt' in time)
    return {
      allDay: false,
      startDate: new Date(time.startsAt),
      endDate: new Date(time.endsAt),
      timeZone: time.timezone,
    };
  // An iPhone takes the day that its own clock shows.
  if (Platform.OS === 'ios') {
    const midnight = new Date(`${time.date}T00:00:00`);
    return { allDay: true, startDate: midnight, endDate: midnight };
  }
  // Android wants midnight to midnight in UTC. Without the zone, a calendar can
  // read it in the zone of the phone: in Mexico, that is the day before.
  return {
    allDay: true,
    startDate: new Date(`${time.date}T00:00:00Z`),
    endDate: new Date(`${addDays(time.date, 1)}T00:00:00Z`),
    timeZone: 'UTC',
  };
}

let opening = false;
/** What the person did in the window is not known. */
export async function openCalendarWindow({ time, ...texts }: CalendarEntry) {
  // Another tap, before the window covers the button. It does not wait for the
  // answer of the phone, which can get lost and would leave the button dead.
  if (opening) return;
  opening = true;
  const release = () => {
    opening = false;
  };
  const timer = setTimeout(release, 1000);
  try {
    await createEventInCalendarAsync(
      { ...texts, ...dates(time) },
      // Otherwise Back does not lead from Android's calendar to Mireqo.
      { startNewActivityTask: false },
    );
  } catch (error) {
    clearTimeout(timer);
    release();
    throw error;
  }
}
