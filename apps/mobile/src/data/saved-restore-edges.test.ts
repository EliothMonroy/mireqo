import { createReminders } from './reminders';
import { createSavedStore } from './saved-store';
import {
  detailSnapshot,
  summarySnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';

const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
  ctx.area,
  ctx.demo,
);
const startsAt = '2026-10-10T02:00:00Z';
const now = Date.parse('2026-10-01T02:00:00Z');
const snapshot = (id: string): EventSnapshot => ({
  ...base,
  event: {
    ...base.event,
    id,
    schedule: { kind: 'exact', startsAt, timezone: 'America/Mexico_City' },
  },
});

// Reading a row costs 2 ms on this clock. Timers run only when `turn` is
// called, so a test can stop them, as Android does in the background.
let time = 0;
let timers: (() => void)[] = [];
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
async function turn() {
  timers.splice(0).forEach((run) => run());
  await settle();
}
async function finish() {
  for (let i = 0; i < 1_000 && timers.length; i++) await turn();
}
beforeEach(() => {
  time = 0;
  timers = [];
  jest.spyOn(performance, 'now').mockImplementation(() => time);
  jest
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation(((run: () => void) => timers.push(run)) as never);
});
afterEach(() => jest.restoreAllMocks());

function phone(count: number) {
  const texts = Array.from({ length: count }, (_, i) =>
    JSON.stringify(snapshot(`event-${i}`)),
  );
  const read = jest.fn(async () =>
    texts.map((_, i) => ({
      id: `event-${i}`,
      get snapshot() {
        time += 2;
        return texts[i]!;
      },
    })),
  );
  const write = jest.fn(async () => {});
  const store = createSavedStore({ initialize: async () => {}, read, write });
  const published: boolean[] = [];
  store.subscribe(() => published.push(store.getSnapshot().ready));
  return { store, texts, read, write, published };
}

test('retries and another hydrate during a restore join it', async () => {
  const { store, read, published } = phone(60);
  const first = store.hydrate();
  await settle();
  expect(timers).toHaveLength(1);
  expect(store.hydrate()).toBe(first);
  store.retry();
  await turn();
  store.retry();
  expect(timers).toHaveLength(1);
  await finish();
  await first;
  expect(read).toHaveBeenCalledTimes(1);
  expect(published).toEqual([true]);
});

test('a last row that fails leaves no timer, and later changes are stored after a retry', async () => {
  const { store, texts, read, write, published } = phone(60);
  const good = texts[59]!;
  texts[59] = '{}';
  void store.hydrate();
  await settle();
  store.retry();
  await finish();
  expect(published).toEqual([false]);
  expect(timers).toHaveLength(0);
  store.toggle(snapshot('new'));
  expect(write).not.toHaveBeenCalled();
  texts[59] = good;
  store.retry();
  await settle();
  await finish();
  expect(read).toHaveBeenCalledTimes(2);
  store.toggle(snapshot('event-59'));
  await store.settled();
  expect(write).toHaveBeenCalledWith([
    expect.objectContaining({ id: 'event-59', value: null }),
  ]);
  expect(Object.keys(store.getSnapshot().entries)).toHaveLength(59);
});

test('a restore that stops in the background ends after the return', async () => {
  const { store } = phone(60);
  void store.hydrate();
  await settle();
  await turn();
  for (let i = 0; i < 20; i++) await settle();
  expect(store.getSnapshot()).toMatchObject({ ready: false, error: null });
  store.retry();
  await finish();
  expect(Object.keys(store.getSnapshot().entries)).toHaveLength(60);
});

test.each([
  ['restored', '["1-day"]', false],
  ['restored with reminders never chosen', null, false],
  ['not restored', '["1-day"]', true],
])(
  'scheduled reminders are left alone until saved events are %s',
  async (_, choice, fails) => {
    const { store, texts } = phone(60);
    if (fails) texts[59] = '{}';
    const id = 'mireqo.reminder:event-59';
    const scheduler = {
      permission: jest.fn(async () => 'granted' as const),
      requestPermission: jest.fn(async () => 'granted' as const),
      scheduled: jest.fn(async () => [
        { id, title: 'old', body: 'old', at: '2026-10-09T02:00:00.000Z' },
      ]),
      schedule: jest.fn(async () => {}),
      cancel: jest.fn(async () => {}),
      openSettings: jest.fn(async () => {}),
    };
    const reminders = createReminders(
      {
        initialize: async () => {},
        read: async () => choice,
        write: async () => {},
      },
      store,
      scheduler as never,
      () => now,
    );
    await reminders.hydrate();
    void store.hydrate();
    await settle();
    let turns = 0;
    while (timers.length) {
      reminders.open();
      reminders.retryScheduling();
      await turn();
      if (timers.length) {
        turns++;
        expect(scheduler.scheduled).not.toHaveBeenCalled();
      }
    }
    expect(turns).toBeGreaterThan(5);
    await settle();
    await reminders.settled();
    if (fails) {
      expect(scheduler.scheduled).not.toHaveBeenCalled();
      expect(scheduler.cancel).not.toHaveBeenCalled();
    } else if (choice) {
      // Every event was known at once: none was taken for a removed one.
      expect(
        new Set(
          (scheduler.schedule.mock.calls as unknown as [{ id: string }][]).map(
            ([reminder]) => reminder.id,
          ),
        ).size,
      ).toBeGreaterThan(40);
    }
  },
);

test('details that arrive while restoring neither add an event nor stop the restore', async () => {
  const { store, write } = phone(60);
  void store.hydrate();
  await settle();
  const { event, area, demo } = snapshot('stranger');
  store.enrich(
    detailSnapshot({
      event,
      area,
      demo,
      details: {
        endsAt: null,
        description: null,
        address: null,
        externalUrl: null,
      },
    }),
    store.revision('stranger'),
  );
  await finish();
  expect(store.getSnapshot().entries.stranger).toBeUndefined();
  expect(Object.keys(store.getSnapshot().entries)).toHaveLength(60);
  expect(write).not.toHaveBeenCalled();
});
