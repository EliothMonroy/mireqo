import type { EventSummary } from '@mireqo/contracts';
import { createReminders, parseReminderChoice } from './reminders';
import { createSavedStore, type SavedStorage } from './saved-store';
import { getEventDetails } from './event-details';
import type { ScheduledReminder } from '../domain/reminders';
import { detailsOf, exactAt, savedEvent } from '../test/discovery-fixtures';
import { fakeScheduler, tick } from '../test/reminders-fixtures';
import { memory, savedStore } from '../test/stores';
jest.mock('./event-details');

const start = Date.parse('2026-03-10T02:00:00Z');
const snapshot = (id: string, days = 0, event: Partial<EventSummary> = {}) =>
  savedEvent({
    id,
    title: id,
    schedule: exactAt(start + days * 86_400_000),
    ...event,
  });

let now = 0;
beforeEach(() => {
  now = start - 3 * 86_400_000;
  jest.mocked(getEventDetails).mockReset();
});

const storeReading = (
  read: SavedStorage['read'],
  write: SavedStorage['write'] = async () => {},
) => createSavedStore({ initialize: async () => {}, read, write });
const unreadable = () =>
  storeReading(() => Promise.reject(new Error('unavailable')));
const preferences = (stored: string | null = null) =>
  memory(stored === null ? {} : { reminders: stored });
async function idle(store: ReturnType<typeof createReminders>) {
  for (let i = 0; i < 5; i++) {
    await tick();
    await store.settled();
  }
}
async function app({
  events = [snapshot('a'), snapshot('b', 30)],
  stored = '["1-day"]' as string | null,
  phone = fakeScheduler(),
  keyValues = preferences(stored),
  saved = savedStore(events),
} = {}) {
  const reminders = createReminders(
    keyValues,
    saved,
    phone.scheduler,
    () => now,
  );
  await Promise.all([saved.hydrate(), reminders.hydrate()]);
  await idle(reminders);
  return { reminders, saved, keyValues, ...phone };
}
const ids = (phone: ReturnType<typeof fakeScheduler>['phone']) =>
  [...phone.reminders.keys()].sort();
const both = ['mireqo.reminder:a', 'mireqo.reminder:b'];

test('stored values are reduced to known choices', () => {
  expect(parseReminderChoice(['off'])).toEqual(['off']);
  expect(parseReminderChoice(['on-day'])).toEqual(['on-day']);
  for (const value of [[], ['weekly'], [7]])
    expect(parseReminderChoice(value)).toEqual([]);
});

test('one reminder for each saved event, unchanged by another launch', async () => {
  const first = await app();
  expect(ids(first.phone)).toEqual(both);
  first.scheduler.schedule.mockClear();
  first.reminders.open();
  await idle(first.reminders);
  expect(first.scheduler.schedule).not.toHaveBeenCalled();
  expect(first.scheduler.cancel).not.toHaveBeenCalled();
  expect(first.scheduler.requestPermission).not.toHaveBeenCalled();
});

test('rapid save, unsave and turning off leave the latest state', async () => {
  const test = await app();
  const added = snapshot('c', 1);
  for (let i = 0; i < 3; i++) test.saved.toggle(added);
  await idle(test.reminders);
  expect(ids(test.phone)).toEqual([...both, 'mireqo.reminder:c']);
  test.saved.toggle(added);
  test.saved.toggle(snapshot('a'));
  await idle(test.reminders);
  expect(ids(test.phone)).toEqual(['mireqo.reminder:b']);
  test.reminders.choose('off');
  test.reminders.choose('2-hours');
  test.reminders.choose('off');
  await idle(test.reminders);
  expect(ids(test.phone)).toEqual([]);
  expect(test.keyValues.values.get('reminders')).toBe('["off"]');
});

test('the choice survives a restart and another time moves the reminder', async () => {
  const keyValues = preferences();
  const phone = fakeScheduler();
  const first = await app({ keyValues, phone });
  expect(ids(first.phone)).toEqual([]);
  await first.reminders.turnOn();
  await idle(first.reminders);
  const early = phone.phone.reminders.get(both[0]!)!.at;
  first.reminders.choose('2-hours');
  await idle(first.reminders);
  expect(phone.phone.reminders.get(both[0]!)!.at > early).toBe(true);
  const second = await app({ keyValues, phone });
  expect(second.reminders.getSnapshot().choice).toBe('2-hours');
  expect(ids(phone.phone)).toEqual(both);
});

test.each([
  [
    'the choice',
    () => {
      const keyValues = preferences();
      keyValues.read.mockRejectedValue(new Error('unavailable'));
      return { keyValues };
    },
  ],
  ['saved events', () => ({ saved: unreadable() })],
])('nothing is cancelled when %s cannot be read', async (_, broken) => {
  const phone = fakeScheduler();
  await app({ phone });
  const test = await app({ phone, ...broken() });
  test.reminders.open();
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual(both);
  expect(phone.scheduler.cancel).not.toHaveBeenCalled();
});

test('nothing is cancelled while the choice and saved events load', async () => {
  const phone = fakeScheduler();
  await app({ phone });
  const saved = savedStore([]);
  const reminders = createReminders(
    preferences('["1-day"]'),
    saved,
    phone.scheduler,
    () => now,
  );
  reminders.open();
  await reminders.hydrate();
  await idle(reminders);
  expect(ids(phone.phone)).toEqual(both);
});

test('a refusal is kept as the choice; permission given later schedules', async () => {
  const phone = fakeScheduler('askable');
  phone.phone.answer = 'denied';
  const test = await app({ stored: null, phone });
  test.reminders.open();
  await idle(test.reminders);
  expect(phone.scheduler.requestPermission).not.toHaveBeenCalled();
  await test.reminders.turnOn();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot()).toMatchObject({
    choice: '1-day',
    permission: 'denied',
  });
  expect(ids(phone.phone)).toEqual([]);
  // Back from the phone's settings.
  phone.phone.permission = 'granted';
  test.reminders.open();
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual(both);
  expect(phone.scheduler.requestPermission).toHaveBeenCalledTimes(1);
  // Removed again later.
  phone.phone.permission = 'denied';
  test.reminders.open();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().permission).toBe('denied');
});

test('no permission is reported while the phone is asking', async () => {
  const phone = fakeScheduler('denied');
  let answer!: (value: 'granted') => void;
  phone.scheduler.requestPermission.mockImplementation(
    () => new Promise((done) => (answer = done)),
  );
  const test = await app({ stored: null, phone });
  const asked = test.reminders.turnOn();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().permission).toBeNull();
  phone.phone.permission = 'granted';
  answer('granted');
  await asked;
  expect(test.reminders.getSnapshot().permission).toBe('granted');
  expect(ids(phone.phone)).toEqual(both);
});

test('a failed scheduling is reported, the rest is scheduled, and it is tried again', async () => {
  const phone = fakeScheduler();
  phone.scheduler.schedule.mockRejectedValueOnce(new Error('full'));
  const test = await app({ phone });
  expect(test.reminders.getSnapshot().failed).toBe(true);
  expect(ids(phone.phone)).toEqual(['mireqo.reminder:b']);
  test.reminders.open();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().failed).toBe(false);
  expect(ids(phone.phone)).toEqual(both);
});

test('opening refreshes near events at most once an hour and moves their reminders', async () => {
  const moved = snapshot('a', 2);
  jest.mocked(getEventDetails).mockResolvedValue(detailsOf(moved));
  const test = await app();
  expect(getEventDetails).not.toHaveBeenCalled();
  test.reminders.open();
  await idle(test.reminders);
  // Only the one within 7 days.
  expect(jest.mocked(getEventDetails).mock.calls.map(([id]) => id)).toEqual([
    'a',
  ]);
  expect(test.phone.reminders.get(both[0]!)!.at).toBe(
    new Date(start + 86_400_000).toISOString(),
  );
  now += 3_599_000;
  test.reminders.open();
  await idle(test.reminders);
  expect(getEventDetails).toHaveBeenCalledTimes(1);
  now += 1_000;
  test.reminders.open();
  await idle(test.reminders);
  expect(getEventDetails).toHaveBeenCalledTimes(2);
});

test.each(['["off"]', null])(
  'opening with reminders %s does not refresh',
  async (stored) => {
    const test = await app({ stored });
    test.reminders.open();
    await idle(test.reminders);
    expect(getEventDetails).not.toHaveBeenCalled();
  },
);

test('a failed refresh is silent and keeps the reminder', async () => {
  jest.mocked(getEventDetails).mockRejectedValue(new Error('offline'));
  const test = await app();
  test.reminders.open();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().failed).toBe(false);
  expect(test.saved.getSnapshot().error).toBeNull();
  expect(ids(test.phone)).toEqual(both);
});

test('turning off removes the reminders even when saved events cannot be read', async () => {
  const phone = fakeScheduler();
  await app({ phone });
  const test = await app({
    phone,
    saved: unreadable(),
  });
  expect(ids(phone.phone)).toEqual(both);
  test.reminders.choose('off');
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual([]);
  expect(test.reminders.getSnapshot().failed).toBe(false);
});

test('reminders that need unreadable saved events say so, and trying again loads them', async () => {
  const phone = fakeScheduler();
  const read = jest
    .fn()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue([
      { id: 'a', snapshot: JSON.stringify(snapshot('a')) },
      { id: 'b', snapshot: JSON.stringify(snapshot('b', 30)) },
    ]);
  const test = await app({
    phone,
    stored: null,
    saved: storeReading(read),
  });
  expect(test.reminders.getSnapshot().failed).toBe(false);
  await test.reminders.turnOn();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().failed).toBe(true);
  test.reminders.retryScheduling();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().failed).toBe(true);
  // The message promises another try on the next opening.
  test.reminders.open();
  await idle(test.reminders);
  expect(test.reminders.getSnapshot().failed).toBe(false);
  expect(ids(phone.phone)).toEqual(both);
});

test('turned off and on again without saved events, no reminder is removed late', async () => {
  const phone = fakeScheduler();
  await app({ phone });
  const test = await app({
    phone,
    saved: unreadable(),
  });
  let release!: () => void;
  phone.scheduler.scheduled.mockImplementationOnce(async () => {
    await new Promise<void>((done) => (release = done));
    return [...phone.phone.reminders.values()];
  });
  test.reminders.choose('off');
  await tick();
  test.reminders.choose('1-day');
  release();
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual(both);
  expect(test.reminders.getSnapshot().failed).toBe(true);
});

test('the reminder of a saved event that cannot be read stays until turned off', async () => {
  const phone = fakeScheduler();
  await app({ phone });
  const test = await app({
    phone,
    saved: storeReading(async () => [
      { id: 'a', snapshot: '{"event":' },
      { id: 'b', snapshot: JSON.stringify(snapshot('b', 30)) },
    ]),
  });
  expect(ids(phone.phone)).toEqual(both);
  test.saved.toggle(snapshot('b', 30));
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual([both[0]]);
  test.reminders.choose('off');
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual([]);
});

test('settings that cannot be opened are reported until they can', async () => {
  const test = await app();
  test.scheduler.openSettings.mockRejectedValueOnce(new Error('no activity'));
  await test.reminders.openSettings();
  expect(test.reminders.getSnapshot().settingsFailed).toBe(true);
  await test.reminders.openSettings();
  expect(test.reminders.getSnapshot().settingsFailed).toBe(false);
});

test('an unreadable event whose new save fails keeps its reminder', async () => {
  const phone = fakeScheduler();
  await app({ phone });
  const write = jest.fn().mockRejectedValueOnce(new Error('full'));
  const test = await app({
    phone,
    saved: storeReading(async () => [{ id: 'a', snapshot: '{' }], write),
  });
  const before = [...phone.phone.reminders.values()];
  // Without a date, so that it would have no reminder once stored.
  test.saved.toggle(snapshot('a', 0, { schedule: { kind: 'unannounced' } }));
  await idle(test.reminders);
  await test.saved.settled();
  await idle(test.reminders);
  expect(before.map(({ id }) => id)).toContain(both[0]);
  expect(phone.phone.reminders.get(both[0]!)).toEqual(before[0]);
  test.saved.retry();
  await test.saved.settled();
  await idle(test.reminders);
  expect(ids(phone.phone)).toEqual([]);
});

test('changes made while the phone is slow leave one reminder for each event', async () => {
  const test = await app({ events: [snapshot('a')] });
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
  expect(ids(test.phone)).toEqual([both[0]]);
  expect(test.phone.reminders.get(both[0]!)!.at).toBe(
    '2026-03-09T15:00:00.000Z',
  );
});

// The store publishes once more when its write ends, which would hide a lost run.
test('a removal during a run is applied without any later change', async () => {
  const test = await app({
    saved: savedStore([snapshot('a')], () => new Promise(() => {})),
  });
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
  expect(ids(test.phone)).toEqual([both[0]]);
});

test('past the limit, a removal lets the next soonest in', async () => {
  const events = Array.from({ length: 60 }, (_, i) => snapshot(`e${i}`, i));
  const test = await app({ events });
  expect(test.phone.reminders.size).toBe(50);
  expect(test.phone.reminders.has('mireqo.reminder:e50')).toBe(false);
  for (const event of events.slice(0, 5)) test.saved.toggle(event);
  await idle(test.reminders);
  expect(test.phone.reminders.size).toBe(50);
  expect(test.phone.reminders.has('mireqo.reminder:e54')).toBe(true);
  expect(test.phone.reminders.has('mireqo.reminder:e0')).toBe(false);
  for (const event of events.slice(5)) test.saved.toggle(event);
  await idle(test.reminders);
  expect(test.phone.reminders.size).toBe(0);
});

test('an event found cancelled on opening loses its reminder', async () => {
  const test = await app();
  jest
    .mocked(getEventDetails)
    .mockResolvedValue(detailsOf(snapshot('a', 0, { status: 'cancelled' })));
  test.reminders.open();
  await idle(test.reminders);
  expect(ids(test.phone)).toEqual(['mireqo.reminder:b']);
});

test('a question never answered does not stop reminders once permission is there', async () => {
  const test = await app({ events: [snapshot('a')], stored: null });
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
  const test = await app({ events: [snapshot('a')] });
  test.phone.permission = 'askable';
  test.reminders.open();
  test.saved.toggle(snapshot('b'));
  test.reminders.choose('2-hours');
  test.reminders.retryScheduling();
  await idle(test.reminders);
  expect(test.scheduler.requestPermission).not.toHaveBeenCalled();
  expect(test.phone.reminders.size).toBe(0);
});
