import { createSavedStore } from './saved-store';
import {
  detailSnapshot,
  summarySnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';

const ctx = context();
const event = page({ areaId: 'coacalco', context: 'x', date: 'default' })
  .items[0]!;
const summary = (id: string) =>
  summarySnapshot({ ...event, id }, ctx.area, ctx.demo);
const details = (id: string, title: string, minute: number) =>
  detailSnapshot(
    {
      event: { ...event, id, title },
      area: ctx.area,
      demo: ctx.demo,
      details: {
        endsAt: null,
        description: null,
        address: null,
        externalUrl: null,
      },
    },
    `2026-09-20T12:${String(minute).padStart(2, '0')}:00.000Z`,
  );

// Stored rows that the test releases, and every write in order.
function phone(...saved: EventSnapshot[]) {
  const rows = new Map(saved.map((s) => [s.event.id, JSON.stringify(s)]));
  const writes: [string, string | null][] = [];
  let release = () => {};
  const store = createSavedStore({
    initialize: async () => {},
    read: () =>
      new Promise((resolve) => {
        release = () =>
          resolve([...rows].map(([id, snapshot]) => ({ id, snapshot })));
      }),
    write: async (changes) => {
      for (const { id, value } of changes)
        writes.push([id, value && value.event.title]);
    },
  });
  const restore = async () => {
    const done = store.hydrate();
    await new Promise<void>((resolve) => setImmediate(resolve));
    release();
    await done;
  };
  const early = (snapshot: EventSnapshot) =>
    store.enrich(snapshot, store.revision(snapshot.event.id));
  const titles = () =>
    Object.fromEntries(
      Object.values(store.getSnapshot().entries).map((s) => [
        s.event.id,
        s.event.title,
      ]),
    );
  return { store, rows, writes, restore, early, titles };
}

test.each([
  ['older first', [1, 5]],
  ['newer first', [5, 1]],
  ['newest between', [3, 5, 1]],
])(
  'of several early details of one event, %s, only the newest is stored',
  async (_, minutes) => {
    const { store, writes, restore, early, titles } = phone(summary('a'));
    minutes.forEach((minute) => early(details('a', `at ${minute}`, minute)));
    await restore();
    await store.settled();
    expect(titles()).toEqual({ a: 'at 5' });
    expect(writes).toEqual([['a', 'at 5']]);
  },
);

test('early details never replace newer stored ones', async () => {
  const { store, writes, restore, early, titles } = phone(
    details('a', 'stored', 9),
  );
  early(details('a', 'early', 5));
  await restore();
  await store.settled();
  expect(titles()).toEqual({ a: 'stored' });
  expect(writes).toEqual([]);
});

test('early details of an event that is not saved are let go, also when it is saved later', async () => {
  const { store, rows, writes, restore, early, titles } = phone(summary('a'));
  early(details('b', 'early', 5));
  await restore();
  expect(titles()).toEqual({ a: event.title });
  store.toggle(summary('b'));
  // A later restore finds nothing left to apply.
  rows.set('b', JSON.stringify(summary('b')));
  await restore();
  await store.settled();
  expect(writes).toEqual([['b', event.title]]);
});

test('early details do not hide a corrupt row, and are applied once after a retry', async () => {
  const { store, rows, writes, restore, early, titles } = phone(summary('a'));
  const good = rows.get('a')!;
  rows.set('a', '{"event":');
  early(details('a', 'early', 5));
  await restore();
  expect(store.getSnapshot()).toMatchObject({ ready: false });
  expect(store.getSnapshot().error).not.toBeNull();
  expect(titles()).toEqual({});
  early(details('a', 'between', 6));
  expect(writes).toEqual([]);
  rows.set('a', good);
  await restore();
  await store.settled();
  expect(titles()).toEqual({ a: 'between' });
  expect(writes).toEqual([['a', 'between']]);
});

test('a removal right after the restore wins over early details, also on disk', async () => {
  const { store, writes, restore, early, titles } = phone(
    summary('a'),
    summary('b'),
  );
  early(details('a', 'early', 5));
  await restore();
  store.toggle(store.getSnapshot().entries.a!);
  await store.settled();
  expect(titles()).toEqual({ b: event.title });
  expect(writes).toEqual([
    ['a', 'early'],
    ['a', null],
  ]);
  store.toggle(summary('a'));
  expect(titles().a).toBe('early');
});

test('a removal made by a listener at the moment of ready is not undone', async () => {
  const { store, writes, restore, early, titles } = phone(summary('a'));
  early(details('a', 'early', 5));
  const stop = store.subscribe(() => {
    stop();
    store.toggle(summary('a'));
  });
  await restore();
  await store.settled();
  expect(titles()).toEqual({});
  expect(writes).toEqual([['a', null]]);
});
