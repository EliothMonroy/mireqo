import type { EventSummary } from '@mireqo/contracts';
import { createReminders } from './reminders';
import { createSavedStore } from './saved-store';
import { getEventDetails } from './event-details';
import { reminderAt, type ScheduledReminder } from '../domain/reminders';
import { summarySnapshot, type EventSnapshot } from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
import { fakeScheduler, tick } from '../test/reminders-fixtures';
jest.mock('./event-details', () =>
  jest
    .requireActual<typeof import('../test/event-details-fixtures')>(
      '../test/event-details-fixtures',
    )
    .fakeEventDetails(),
);

const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }, 'Concert')
    .items[0]!,
  ctx.area,
  ctx.demo,
);
const start = Date.parse('2026-03-10T02:00:00Z');
const now = start - 3 * 86_400_000;
function snapshot(
  id: string,
  minutes = 0,
  event: Partial<EventSummary> = {},
): EventSnapshot {
  return {
    ...base,
    event: {
      ...base.event,
      id,
      title: id,
      status: 'scheduled',
      schedule: {
        kind: 'exact',
        startsAt: new Date(start + minutes * 60_000)
          .toISOString()
          .replace('.000', ''),
        timezone: 'America/Mexico_City',
      },
      ...event,
    },
  };
}
async function app(
  events: EventSnapshot[],
  stored: string | null,
  write: () => Promise<void> = async () => {},
) {
  const phone = fakeScheduler();
  let value = stored;
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () =>
      events.map((s) => ({ id: s.event.id, snapshot: JSON.stringify(s) })),
    write,
  });
  const reminders = createReminders(
    {
      initialize: async () => {},
      read: async () => value,
      write: async (_: string, next: string) => {
        value = next;
      },
    },
    saved,
    phone.scheduler,
    () => now,
  );
  await Promise.all([saved.hydrate(), reminders.hydrate()]);
  await idle(reminders);
  return { reminders, saved, ...phone };
}
async function idle(store: ReturnType<typeof createReminders>) {
  for (let i = 0; i < 5; i++) {
    await tick();
    await store.settled();
  }
}
const id = (event: string) => `mireqo.reminder:${event}`;

test.each([
  // Just after midnight on New Year: the reminder falls in the earlier year.
  ['1-day', 'date-only', '2027-01-01', '2026-12-31T15:00:00.000Z'],
  // The first of March follows the end of February, also in a leap year.
  ['1-day', 'date-only', '2028-03-01', '2028-02-29T15:00:00.000Z'],
  ['on-day', 'exact', '2027-01-01T06:05:00Z', '2027-01-01T04:05:00.000Z'],
  ['2-hours', 'exact', '2027-01-01T06:00:00Z', '2027-01-01T04:00:00.000Z'],
  ['1-day', 'exact', '2027-03-01T06:00:00Z', '2027-02-28T06:00:00.000Z'],
] as const)('%s for a %s start of %s', (time, kind, when, expected) => {
  const timezone = 'America/Mexico_City';
  const at = reminderAt(
    kind === 'exact'
      ? { kind, startsAt: when, timezone }
      : { kind, date: when, timezone },
    time,
  )!;
  expect(new Date(at).toISOString()).toBe(expected);
});

test('changes made while the phone is slow leave one reminder for each event', async () => {
  const test = await app([snapshot('a')], '["1-day"]');
  const release: (() => void)[] = [];
  const fast = test.scheduler.schedule.getMockImplementation()!;
  test.scheduler.schedule.mockImplementation(
    (reminder: ScheduledReminder) =>
      new Promise<void>((done) =>
        release.push(() => void fast(reminder).then(done)),
      ),
  );
  const b = snapshot('b', 1);
  test.saved.toggle(b);
  await tick();
  // While b is being scheduled: remove, save, remove it, and change the time.
  test.saved.toggle(b);
  test.saved.toggle(b);
  test.saved.toggle(b);
  test.reminders.choose('2-hours');
  test.reminders.choose('off');
  test.reminders.choose('on-day');
  for (let i = 0; i < 20; i++) {
    release.shift()?.();
    await tick();
  }
  await idle(test.reminders);
  expect([...test.phone.reminders.keys()]).toEqual([id('a')]);
  expect(test.phone.reminders.get(id('a'))!.at).toBe(
    '2026-03-09T15:00:00.000Z',
  );
});

// The store publishes once more when its write ends, which would hide a lost run.
test('a removal during a run is applied without any later change', async () => {
  const test = await app(
    [snapshot('a')],
    '["1-day"]',
    () => new Promise(() => {}),
  );
  const schedule = test.scheduler.schedule.getMockImplementation()!;
  let release!: () => void;
  test.scheduler.schedule.mockImplementationOnce(async (reminder) => {
    await new Promise<void>((done) => (release = done));
    await schedule(reminder);
  });
  const b = snapshot('b', 1);
  test.saved.toggle(b);
  await tick();
  test.saved.toggle(b);
  release();
  await idle(test.reminders);
  expect([...test.phone.reminders.keys()]).toEqual([id('a')]);
});

test('past the limit, a removal lets the next soonest in', async () => {
  const events = Array.from({ length: 60 }, (_, i) => snapshot(`e${i}`, i));
  const test = await app(events, '["1-day"]');
  expect(test.phone.reminders.size).toBe(50);
  expect(test.phone.reminders.has(id('e50'))).toBe(false);
  for (const event of events.slice(0, 5)) test.saved.toggle(event);
  await idle(test.reminders);
  expect(test.phone.reminders.size).toBe(50);
  expect(test.phone.reminders.has(id('e54'))).toBe(true);
  expect(test.phone.reminders.has(id('e0'))).toBe(false);
  for (const event of events.slice(5)) test.saved.toggle(event);
  await idle(test.reminders);
  expect(test.phone.reminders.size).toBe(0);
});

test.each([
  ['cancelled', { status: 'cancelled' as const }, null],
  ['postponed', { status: 'postponed' as const }, null],
  [
    'renamed and moved to another venue',
    { title: 'New name', venue: 'New hall' },
    'New name',
  ],
])(
  'an event found %s on opening updates its reminder',
  async (_, change, title) => {
    const test = await app([snapshot('a')], '["1-day"]');
    const fresh = snapshot('a', 0, change);
    jest.mocked(getEventDetails).mockResolvedValue({
      event: fresh.event,
      area: fresh.area,
      demo: fresh.demo,
      details: {
        endsAt: null,
        description: null,
        address: null,
        externalUrl: null,
      },
    });
    test.reminders.open();
    await idle(test.reminders);
    const found = test.phone.reminders.get(id('a'));
    expect(found?.title ?? null).toBe(title);
    if (title) expect(found!.body).toContain('New hall');
  },
);

test('a question never answered does not stop reminders once permission is there', async () => {
  const test = await app([snapshot('a')], null);
  test.phone.permission = 'askable';
  test.scheduler.requestPermission.mockImplementation(
    () => new Promise(() => {}),
  );
  void test.reminders.turnOn();
  await idle(test.reminders);
  expect(test.phone.reminders.size).toBe(0);
  // Allowed from the phone's settings, then back to the app.
  test.phone.permission = 'granted';
  test.reminders.open();
  await idle(test.reminders);
  expect(test.phone.reminders.size).toBe(1);
});

test('permission is never asked for by opening, saving or choosing', async () => {
  const test = await app([snapshot('a')], '["1-day"]');
  test.phone.permission = 'askable';
  test.reminders.open();
  test.saved.toggle(snapshot('b'));
  test.reminders.choose('2-hours');
  test.reminders.retryScheduling();
  await idle(test.reminders);
  expect(test.scheduler.requestPermission).not.toHaveBeenCalled();
  expect(test.phone.reminders.size).toBe(0);
});
