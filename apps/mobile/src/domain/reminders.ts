import type { EventSummary } from '@mireqo/contracts';
import { reuse } from './formatters';
import { localDay, type EventSnapshot } from './saved-event';

export const reminderTimes = [
  { id: '1-day', label: '1 day before' },
  { id: 'on-day', label: 'On the day' },
  { id: '2-hours', label: '2 hours before' },
] as const;
export type ReminderTime = (typeof reminderTimes)[number]['id'];
export type ReminderChoice = 'off' | ReminderTime;
export const isReminderTime = (value: unknown): value is ReminderTime =>
  reminderTimes.some(({ id }) => id === value);

export interface ScheduledReminder {
  id: string;
  title: string;
  body: string;
  // When it is due, as an ISO instant.
  at: string;
}

// Marks the notifications that are Mireqo's reminders; nothing else is touched.
export const reminderPrefix = 'mireqo.reminder:';
// iOS keeps a limited number of scheduled notifications for each app.
export const reminderLimit = 50;
// A moment this close has passed by the time the phone is asked for it.
export const reminderLead = 2000;

const hour = 3_600_000;
const dayLength = 24 * hour;

const clockFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }),
);
const dayFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      timeZone,
    }),
);
const timeFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }),
);

// The instant at which the clocks in `timezone` show 9:00 AM on `date`.
function morningOf(date: string, timezone: string): number {
  const wanted = Date.parse(`${date}T09:00:00Z`);
  const format = clockFormat(timezone);
  const shown = (instant: number) => {
    const parts = format.formatToParts(instant);
    const part = (type: string) =>
      Number(parts.find((p) => p.type === type)!.value);
    return Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour') % 24,
      part('minute'),
    );
  };
  // The second step settles a zone whose offset differs at the first guess.
  let instant = wanted - (shown(wanted) - wanted);
  instant -= shown(instant) - wanted;
  return instant;
}

const dayBefore = (date: string) =>
  new Date(Date.parse(`${date}T12:00:00Z`) - dayLength)
    .toISOString()
    .slice(0, 10);

/** When to remind of a schedule; null when it has no announced date. */
export function reminderAt(
  schedule: EventSummary['schedule'],
  time: ReminderTime,
): number | null {
  if (schedule.kind === 'unannounced') return null;
  if (schedule.kind === 'date-only')
    return morningOf(
      time === '1-day' ? dayBefore(schedule.date) : schedule.date,
      schedule.timezone,
    );
  const start = Date.parse(schedule.startsAt);
  if (time === '1-day') return start - dayLength;
  if (time === '2-hours') return start - 2 * hour;
  return Math.min(
    morningOf(localDay(start, schedule.timezone), schedule.timezone),
    start - 2 * hour,
  );
}

// Never "tomorrow" or "in 2 hours": the phone may deliver it late.
function reminderText({ event, demo }: EventSnapshot): string {
  const { schedule } = event;
  if (schedule.kind === 'unannounced') return '';
  const exact = schedule.kind === 'exact';
  // UTC only carries a calendar date; no event time is inferred from it.
  const instant = new Date(
    exact ? schedule.startsAt : `${schedule.date}T12:00:00Z`,
  );
  const timeZone = exact ? schedule.timezone : 'UTC';
  const day = dayFormat(timeZone).format(instant);
  const clock = exact
    ? `${timeFormat(timeZone).format(instant)} (Mexico City time)`
    : 'Time to be announced';
  return [demo.isDemo ? 'Demonstration event' : null, day, clock, event.venue]
    .filter(Boolean)
    .join(' · ');
}

/**
 * What to change so that the phone's scheduled reminders match the saved
 * events. A null time means that no reminder is wanted.
 */
export function planReminders(
  snapshots: EventSnapshot[],
  time: ReminderTime | null,
  now: number,
  scheduled: ScheduledReminder[],
): { cancel: string[]; schedule: ScheduledReminder[] } {
  const ours = new Map(
    scheduled
      .filter(({ id }) => id.startsWith(reminderPrefix))
      .map((reminder) => [reminder.id, reminder]),
  );
  const unchanged = (wanted: ScheduledReminder) => {
    const found = ours.get(wanted.id);
    return (
      found?.at === wanted.at &&
      found.title === wanted.title &&
      found.body === wanted.body
    );
  };
  const eligible = (time ? snapshots : []).flatMap((snapshot) => {
    const { event } = snapshot;
    const at =
      event.status === 'scheduled' ? reminderAt(event.schedule, time!) : null;
    return at === null
      ? []
      : [
          {
            id: `${reminderPrefix}${event.id}`,
            title: event.title,
            body: reminderText(snapshot),
            at: new Date(at).toISOString(),
          },
        ];
  });
  const coming = eligible
    .filter(({ at }) => Date.parse(at) - now >= reminderLead)
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
    .slice(0, reminderLimit);
  // Android may deliver late: one that is due but still waiting is left alone.
  const due = eligible.filter(
    (wanted) => Date.parse(wanted.at) - now < reminderLead && unchanged(wanted),
  );
  const keep = new Set([...coming, ...due].map(({ id }) => id));
  return {
    cancel: [...ours.keys()].filter((id) => !keep.has(id)),
    // Scheduling under the same identifier replaces the earlier reminder.
    schedule: coming.filter((wanted) => !unchanged(wanted)),
  };
}

/** Events near enough that a change to them matters for a reminder soon. */
export function startingSoon(
  snapshots: EventSnapshot[],
  now: number,
): string[] {
  const end = now + 7 * dayLength;
  return snapshots
    .filter(({ event: { schedule } }) => {
      if (schedule.kind === 'unannounced') return false;
      if (schedule.kind === 'date-only')
        return (
          schedule.date >= localDay(now, schedule.timezone) &&
          schedule.date <= localDay(end, schedule.timezone)
        );
      const start = Date.parse(schedule.startsAt);
      return start > now && start <= end;
    })
    .map(({ event }) => event.id);
}
