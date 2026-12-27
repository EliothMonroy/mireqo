import { createSavedStore } from './saved-store';
import { detailSnapshot, summarySnapshot } from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';

const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
  ctx.area,
  ctx.demo,
);
const snapshot = (id: string) => ({ ...base, event: { ...base.event, id } });

// Reading a row costs 2 ms on this clock, as on a slow phone.
const cost = 2;
let time = 0;
beforeEach(() => {
  time = 0;
  jest.spyOn(performance, 'now').mockImplementation(() => time);
});
afterEach(() => jest.restoreAllMocks());

function phone(count: number) {
  const texts = Array.from({ length: count }, (_, i) =>
    JSON.stringify(snapshot(`event-${i}`)),
  );
  const work = { read: 0, turn: 0, longest: 0 };
  const rows = texts.map((_, i) => ({
    id: `event-${i}`,
    get snapshot() {
      time += cost;
      work.read++;
      work.longest = Math.max(work.longest, ++work.turn);
      return texts[i]!;
    },
  }));
  const write = jest.fn(async (_changes: unknown) => {});
  const store = createSavedStore({
    initialize: async () => {},
    read: async () => rows,
    write,
  });
  // Runs `each` whenever the restore lets anything else have the JS thread.
  const watch = async (each: () => void = () => {}) => {
    let done = false;
    const restored = store.hydrate().then(() => {
      done = true;
    });
    while (!done) {
      await new Promise<void>((resolve) => setImmediate(() => resolve()));
      work.turn = 0;
      if (!done) each();
    }
    await restored;
  };
  return { store, texts, work, write, watch };
}

test('restoring many saved events never holds the JS thread for a frame', async () => {
  const { store, work, watch } = phone(200);
  await watch();
  expect(store.getSnapshot().ready).toBe(true);
  expect(Object.keys(store.getSnapshot().entries)).toHaveLength(200);
  expect(work.longest * cost).toBeLessThan(16);
});

test('a few saved events are restored without waiting for another turn', async () => {
  const later = jest.spyOn(globalThis, 'setTimeout');
  const { store, watch } = phone(4);
  await watch();
  expect(store.getSnapshot().ready).toBe(true);
  expect(later).not.toHaveBeenCalled();
});

test('nothing is ready, shown or written until every event is restored', async () => {
  const { store, work, write, watch } = phone(100);
  const published = jest.fn();
  store.subscribe(published);
  let taps = 0;
  await watch(() => {
    if (!work.read) return;
    taps++;
    store.toggle(snapshot('event-1'));
    store.toggle(snapshot('new'));
    expect(store.getSnapshot()).toMatchObject({ ready: false, error: null });
    expect(Object.keys(store.getSnapshot().entries)).toEqual([]);
  });
  expect(taps).toBeGreaterThan(5);
  expect(published).toHaveBeenCalledTimes(1);
  expect(write).not.toHaveBeenCalled();
  store.toggle(snapshot('new'));
  await store.settled();
  expect(write).toHaveBeenCalledTimes(1);
  expect(Object.keys(store.getSnapshot().entries)).toHaveLength(101);
});

test.each([
  ['malformed text', '{"event":'],
  ['an impossible date', { event: { updatedAt: '2026-02-30T12:00:00Z' } }],
  ['another identity', { event: { id: 'event-2' } }],
])(
  'one late row with %s fails the whole restore, and a retry recovers',
  async (_, bad) => {
    const { store, texts, watch } = phone(100);
    const good = texts[90]!;
    const value = JSON.parse(good);
    texts[90] =
      typeof bad === 'string'
        ? bad
        : JSON.stringify({ ...value, event: { ...value.event, ...bad.event } });
    await watch();
    expect(store.getSnapshot()).toMatchObject({
      ready: false,
      error: 'Saved events could not be restored. Retry loading.',
    });
    expect(Object.keys(store.getSnapshot().entries)).toEqual([]);
    texts[90] = good;
    store.retry();
    await watch();
    expect(store.getSnapshot()).toMatchObject({ ready: true, error: null });
    expect(Object.keys(store.getSnapshot().entries)).toHaveLength(100);
  },
);

const detailed = (id: string, description: string, at: string) =>
  detailSnapshot(
    {
      event: snapshot(id).event,
      area: base.area,
      demo: base.demo,
      details: {
        endsAt: null,
        description,
        address: null,
        externalUrl: null,
      },
    },
    at,
  );

test('details that arrive during a restore are applied once it is ready, by the usual rules', async () => {
  const { store, texts, write, work, watch } = phone(100);
  texts[2] = JSON.stringify(
    detailed('event-2', 'Stored', '2026-09-20T12:00:00.000Z'),
  );
  let sent = false;
  await watch(() => {
    expect(write).not.toHaveBeenCalled();
    if (sent || !work.read) return;
    sent = true;
    const send = (id: string, text: string, day: number) =>
      store.enrich(
        detailed(id, text, `2026-09-${day}T12:00:00.000Z`),
        store.revision(id),
      );
    send('event-1', 'Newest', 21);
    send('event-1', 'Older answer', 19);
    send('event-2', 'Older than stored', 19);
    send('stranger', 'Not saved', 21);
    store.enrich(snapshot('event-3'), store.revision('event-3'));
  });
  expect(sent).toBe(true);
  await store.settled();
  const { entries } = store.getSnapshot();
  expect(entries['event-1']?.details?.description).toBe('Newest');
  expect(entries['event-2']?.details?.description).toBe('Stored');
  expect(entries.stranger).toBeUndefined();
  expect(write).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledWith([
    expect.objectContaining({ id: 'event-1', value: entries['event-1'] }),
  ]);
});

test('details that arrive before a failed restore are applied after its retry, and only once', async () => {
  const { store, texts, write, watch } = phone(100);
  const good = texts[90]!;
  texts[90] = '{';
  store.enrich(detailed('event-1', 'Current', '2026-09-21T12:00:00.000Z'), 0);
  await watch();
  expect(store.getSnapshot().ready).toBe(false);
  expect(write).not.toHaveBeenCalled();
  texts[90] = good;
  await watch();
  await store.settled();
  expect(store.getSnapshot().entries['event-1']?.details?.description).toBe(
    'Current',
  );
  // Nothing is left to bring back a removed event.
  store.toggle(snapshot('event-1'));
  await store.hydrate();
  await store.settled();
  expect(write).toHaveBeenCalledTimes(2);
});
