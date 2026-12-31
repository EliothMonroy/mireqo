import { t } from '../text';
import { areaName } from './names';
import { temporalState, type EventSnapshot } from './saved-event';

/** What the phone's own window for a new calendar entry starts with. */
export type CalendarEntry = {
  title: string;
  location: string;
  notes: string;
  /** Instants, or a calendar day of the event when its time is not known. */
  time:
    { startsAt: string; endsAt: string; timezone: string } | { date: string };
};
const joined = (parts: (string | null | undefined)[], separator: string) =>
  parts.filter(Boolean).join(separator);

/** The entry for an event; null when it has no sure date still to come. */
export function calendarEntry(
  snapshot: EventSnapshot,
  now: number,
  link: string | null,
): CalendarEntry | null {
  const { event, details, demo, area } = snapshot;
  const { schedule } = event;
  if (
    event.status !== 'scheduled' ||
    schedule.kind === 'unannounced' ||
    temporalState(snapshot, now) !== 'upcoming'
  )
    return null;
  const exact = schedule.kind === 'exact';
  // An address often names the venue and the area itself.
  const unlessInAddress = (name: string | null) =>
    name && details?.address?.split(/, */).includes(name) ? null : name;
  const instant = (value: string) => new Date(value).toISOString();
  return {
    title: demo.isDemo ? t.calendar.demoTitle(event.title) : event.title,
    location: joined(
      [
        unlessInAddress(event.venue),
        details?.address,
        unlessInAddress(areaName(area)),
      ],
      ', ',
    ),
    notes: joined(
      [
        demo.isDemo ? t.event.share : null,
        !exact
          ? t.event.timeUnknown
          : details?.endsAt
            ? null
            : t.details.endUnknown,
        link,
      ],
      '\n',
    ),
    time: exact
      ? {
          startsAt: instant(schedule.startsAt),
          // Every entry needs an end. The notes say that this one is not known.
          endsAt: instant(details?.endsAt ?? schedule.startsAt),
          timezone: schedule.timezone,
        }
      : { date: schedule.date },
  };
}
