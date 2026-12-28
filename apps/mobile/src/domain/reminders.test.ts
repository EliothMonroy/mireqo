/**
 * A phone far from Mexico City, on the other side of midnight.
 * @jest-environment ./src/test/tokyo-environment.cjs
 */
import type { EventSummary } from '@mireqo/contracts';
import {
  planReminders,
  reminderAt,
  startingSoon,
  type ReminderTime,
  type ScheduledReminder,
} from './reminders';
import { summarySnapshot, type EventSnapshot } from './saved-event';

const timezone = 'America/Mexico_City' as const;
const exact = (startsAt: string) => ({
  kind: 'exact' as const,
  startsAt,
  timezone,
});
const dateOnly = (date: string) => ({
  kind: 'date-only' as const,
  date,
  timezone,
});
// Saturday, Jan 3 2026, 8:00 PM in Mexico City (UTC-6).
const evening = exact('2026-01-04T02:00:00Z');

const base = summarySnapshot(
  {
    id: 'demo:coacalco:01',
    areaId: 'coacalco',
    title: 'Concert',
    image: null,
    venue: null,
    neighborhood: null,
    category: null,
    schedule: evening,
    price: { kind: 'unknown' },
    status: 'scheduled',
    updatedAt: '2025-12-01T00:00:00Z',
  },
  {
    id: 'coacalco',
    name: 'Coacalco',
    administrativeContext: 'Estado de México',
    kind: 'municipality',
    country: 'MX',
    timezone,
  },
  { isDemo: true, referenceDate: '2025-12-01', datasetVersion: 'test' },
);
function snapshot(
  id: string,
  event: Partial<EventSummary> = {},
): EventSnapshot {
  return {
    ...base,
    event: {
      ...base.event,
      id,
      title: 'Concert',
      venue: 'Foro Sol',
      schedule: evening,
      status: 'scheduled',
      ...event,
    },
  };
}
const now = Date.parse('2025-12-01T00:00:00Z');
const plan = (
  snapshots: EventSnapshot[],
  time: ReminderTime | null = '1-day',
  scheduled: ScheduledReminder[] = [],
  at = now,
) => planReminders(snapshots, time, at, scheduled);
const one = (event: Partial<EventSummary> = {}, time?: ReminderTime) =>
  plan([snapshot('a', event)], time).schedule[0]!;

test('the phone of these tests is not in Mexico City', () => {
  expect(new Date(2026, 0, 3).getTimezoneOffset()).toBe(-540);
});

test.each([
  ['1-day', evening, '2026-01-03T02:00:00.000Z'],
  ['on-day', evening, '2026-01-03T15:00:00.000Z'],
  ['2-hours', evening, '2026-01-04T00:00:00.000Z'],
  // 10:30 AM: two hours before is earlier than 9:00 AM.
  ['on-day', exact('2026-01-03T16:30:00Z'), '2026-01-03T14:30:00.000Z'],
  // 11:00 AM: both are 9:00 AM.
  ['on-day', exact('2026-01-03T17:00:00Z'), '2026-01-03T15:00:00.000Z'],
  // 12:30 AM on Jan 3: two hours before falls on the evening of Jan 2.
  ['on-day', exact('2026-01-03T06:30:00Z'), '2026-01-03T04:30:00.000Z'],
  ['1-day', exact('2026-01-03T06:30:00Z'), '2026-01-02T06:30:00.000Z'],
  ['2-hours', exact('2026-01-03T06:30:00Z'), '2026-01-03T04:30:00.000Z'],
  ['1-day', dateOnly('2026-01-01'), '2025-12-31T15:00:00.000Z'],
  // The day before the first of March in a leap year.
  ['1-day', dateOnly('2028-03-01'), '2028-02-29T15:00:00.000Z'],
  ['on-day', dateOnly('2026-01-01'), '2026-01-01T15:00:00.000Z'],
  ['2-hours', dateOnly('2026-01-01'), '2026-01-01T15:00:00.000Z'],
] as const)('%s for %j is %s', (time, schedule, expected) => {
  expect(new Date(reminderAt(schedule, time)!).toISOString()).toBe(expected);
});

test('an unannounced date gets no reminder', () => {
  expect(reminderAt({ kind: 'unannounced' }, '1-day')).toBeNull();
  expect(
    plan([snapshot('a', { schedule: { kind: 'unannounced' } })]).schedule,
  ).toEqual([]);
});

test('a reminder names the event, its day, time and venue', () => {
  const reminder = one();
  expect(reminder.id).toBe('mireqo.reminder:a');
  expect(reminder.title).toBe('Concert');
  // ICU separates the time from PM with a narrow space.
  expect(reminder.body.replace(/\s/g, ' ')).toBe(
    'Demonstration event · Saturday, Jan 3 · 8:00 PM (Mexico City time) · Foro Sol',
  );
  expect(one({ schedule: dateOnly('2026-01-03'), venue: null }).body).toBe(
    'Demonstration event · Saturday, Jan 3 · Time to be announced',
  );
});

test('only demonstrations are marked as such', () => {
  const real = {
    ...snapshot('a'),
    demo: { ...base.demo, isDemo: false },
  } as unknown as EventSnapshot;
  expect(plan([real]).schedule[0]!.body).toMatch(/^Saturday/);
});

test.each(['cancelled', 'postponed'] as const)(
  'a %s event loses its reminder',
  (status) => {
    const before = one();
    expect(plan([snapshot('a', { status })], '1-day', [before])).toEqual({
      cancel: [before.id],
      schedule: [],
    });
  },
);

test('only differences are changed, and other notifications are left', () => {
  const before = one();
  const other = { ...before, id: 'something-else' };
  expect(plan([snapshot('a')], '1-day', [before, other])).toEqual({
    cancel: [],
    schedule: [],
  });
  for (const change of [
    { title: 'Renamed' },
    { venue: 'Another place' },
    { schedule: exact('2026-01-05T02:00:00Z') },
  ]) {
    const changes = plan([snapshot('a', change)], '1-day', [before, other]);
    expect(changes.cancel).toEqual([]);
    expect(changes.schedule.map(({ id }) => id)).toEqual([before.id]);
  }
  expect(plan([snapshot('a')], null, [before, other])).toEqual({
    cancel: [before.id],
    schedule: [],
  });
  expect(plan([], '1-day', [before, other]).cancel).toEqual([before.id]);
});

test('a moment that has passed is not scheduled, one still waiting is kept', () => {
  const before = one();
  const late = Date.parse(before.at) + 60_000;
  expect(plan([snapshot('a')], '1-day', [], late)).toEqual({
    cancel: [],
    schedule: [],
  });
  // Android has not delivered it yet: opening the app must not remove it.
  expect(plan([snapshot('a')], '1-day', [before], late)).toEqual({
    cancel: [],
    schedule: [],
  });
  // It no longer says the right thing, and cannot be scheduled again.
  expect(
    plan([snapshot('a', { title: 'Renamed' })], '1-day', [before], late),
  ).toEqual({ cancel: [before.id], schedule: [] });
});

test('the 50 soonest are scheduled', () => {
  const events = Array.from({ length: 60 }, (_, i) =>
    snapshot(`event-${i}`, {
      schedule: exact(
        new Date(Date.parse(evening.startsAt) + (59 - i) * 60_000)
          .toISOString()
          .replace('.000', ''),
      ),
    }),
  );
  const { schedule } = plan(events);
  expect(schedule).toHaveLength(50);
  expect(schedule[0]!.id).toBe('mireqo.reminder:event-59');
  expect(schedule.at(-1)!.id).toBe('mireqo.reminder:event-10');
});

test('events starting in the next 7 days, by their own calendar', () => {
  // Jan 1, 11:00 PM in Mexico City; already Jan 2 in Tokyo and in UTC.
  const at = Date.parse('2026-01-02T05:00:00Z');
  const events = [
    snapshot('started', { schedule: exact('2026-01-02T04:00:00Z') }),
    snapshot('soon', { schedule: exact('2026-01-09T05:00:00Z') }),
    snapshot('later', { schedule: exact('2026-01-09T05:00:01Z') }),
    snapshot('yesterday', { schedule: dateOnly('2025-12-31') }),
    snapshot('today', { schedule: dateOnly('2026-01-01') }),
    snapshot('week', { schedule: dateOnly('2026-01-08') }),
    snapshot('after', { schedule: dateOnly('2026-01-09') }),
    snapshot('undated', { schedule: { kind: 'unannounced' } }),
    snapshot('cancelled', { status: 'cancelled' }),
  ];
  expect(startingSoon(events, at)).toEqual([
    'soon',
    'today',
    'week',
    'cancelled',
  ]);
});

test('planning builds no formatter for each event', () => {
  const events = Array.from({ length: 100 }, (_, i) =>
    snapshot(`event-${i}`, {
      schedule: i % 2 ? dateOnly('2026-01-03') : evening,
    }),
  );
  const built = jest.spyOn(Intl, 'DateTimeFormat');
  for (const time of ['1-day', 'on-day', '2-hours'] as const)
    plan(events, time);
  // At most one for each of four patterns, for Mexico City and for UTC.
  expect(built.mock.calls.length).toBeLessThanOrEqual(8);
  built.mockRestore();
});
