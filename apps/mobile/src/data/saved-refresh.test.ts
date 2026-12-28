import { refreshSavedEvents } from './saved-refresh';
import {
  createSavedStore,
  type SavedChange,
  type SavedStorage,
} from './saved-store';
import { detailSnapshot } from '../domain/saved-event';
import { detailsOf, savedEvent } from '../test/discovery-fixtures';
import { tick } from '../test/reminders-fixtures';
import { savedStore } from '../test/stores';

const snapshot = (id: string) =>
  savedEvent({ id, title: id }, '2026-01-01T00:00:00.000Z');
const names = (count: number) =>
  Array.from({ length: count }, (_, index) => `event:${index}`);
const details = (id: string) =>
  detailsOf(savedEvent({ id, title: `${id} updated` }), {
    description: 'Fresh',
  });

type Answer = { status?: number; body: unknown };
const batchPath = '/v1/event-details?';
/** The API: `gone` events are not in its catalog, `invalid` ones break the contract. */
function api({
  gone = [] as string[],
  invalid = [] as string[],
  answer = undefined as
    ((path: string, count: number) => Promise<Answer> | undefined) | undefined,
} = {}) {
  const paths: string[] = [];
  const found = (id: string) =>
    invalid.includes(id) ? { ...details(id), details: {} } : details(id);
  const reply = (path: string): Answer => {
    const ids = new URLSearchParams(path.split('?')[1]).getAll('id');
    return {
      body: {
        items: ids.filter((id) => !gone.includes(id)).map(found),
        missing: ids.filter((id) => gone.includes(id)),
      },
    };
  };
  globalThis.fetch = jest.fn(
    (url: string, { signal }: { signal: AbortSignal }) => {
      const path = url.replace(/^https?:\/\/[^/]+/, '');
      paths.push(path);
      return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
        void (
          answer?.(path, paths.length) ?? Promise.resolve(reply(path))
        ).then(
          ({ status = 200, body }) =>
            resolve({ ok: status === 200, status, json: async () => body }),
          reject,
        );
      });
    },
  ) as unknown as typeof fetch;
  return { paths, reply };
}
/** Every request waits until the test answers it. */
function heldApi() {
  const answers: (() => void)[] = [];
  const server = api({
    answer: (path) =>
      new Promise((resolve) => {
        answers.push(() => resolve(server.reply(path)));
      }),
  });
  return { paths: server.paths, answers };
}
async function setup(ids: string[]) {
  const write = jest.fn<Promise<void>, Parameters<SavedStorage['write']>>(
    async () => {},
  );
  const store = savedStore(ids.map(snapshot), write);
  await store.hydrate();
  const publish = jest.fn();
  store.subscribe(publish);
  return {
    store,
    write,
    publish,
    refreshed: () =>
      Object.values(store.getSnapshot().entries)
        .filter((entry) => entry.details)
        .map((entry) => entry.event.id),
  };
}
/** A disk that survives a restart and stores all the changes or none. */
function disk(ids: string[]) {
  const rows = new Map(ids.map((id) => [id, JSON.stringify(snapshot(id))]));
  let fails = (): boolean => false;
  const storage: SavedStorage = {
    initialize: async () => {},
    read: async () => [...rows].map(([id, snapshot]) => ({ id, snapshot })),
    write: async (changes: SavedChange[]) => {
      await Promise.resolve();
      if (fails()) throw new Error('full');
      for (const { id, value } of changes)
        if (value) rows.set(id, JSON.stringify(value));
        else rows.delete(id);
    },
  };
  return {
    failWhen(next: () => boolean) {
      fails = next;
    },
    async open() {
      const store = createSavedStore(storage);
      await store.hydrate();
      return store;
    },
  };
}

afterEach(() => {
  jest.useRealTimers();
});

test.each([
  [50, 1],
  [51, 2],
])(
  '%i saved events take %i requests, publications and transactions',
  async (count, batches) => {
    const { paths } = api();
    const ids = names(count);
    const saved = await setup(ids);
    await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
      failures: 0,
      missing: 0,
    });
    await saved.store.settled();
    expect(saved.refreshed()).toEqual(ids);
    expect(paths).toHaveLength(batches);
    expect(saved.publish).toHaveBeenCalledTimes(batches);
    expect(saved.write).toHaveBeenCalledTimes(batches);
  },
);

test('missing and invalid events are counted, keep their snapshot and do not cost the others', async () => {
  api({ gone: ['event:1', 'event:2'], invalid: ['event:3'] });
  const ids = names(6);
  const saved = await setup(ids);
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 3,
    missing: 2,
  });
  expect(saved.refreshed()).toEqual(['event:0', 'event:4', 'event:5']);
  expect(saved.store.getSnapshot().entries['event:1']).toEqual(
    snapshot('event:1'),
  );
});

test('an ID that the API would refuse is a failure and does not cost its batch', async () => {
  const { paths } = api();
  const ids = ['event:0', 'not/valid', 'event:1'];
  const saved = await setup(['event:0', 'event:1']);
  saved.store.toggle(snapshot('not/valid'));
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 1,
    missing: 0,
  });
  expect(paths).toEqual([`${batchPath}id=event:0&id=event:1`]);
  expect(saved.refreshed()).toEqual(['event:0', 'event:1']);
});

test('a dropped connection fails only its batch', async () => {
  api({
    answer: (_, count) =>
      count === 2 ? Promise.reject(new Error('connection lost')) : undefined,
  });
  const ids = names(200);
  const saved = await setup(ids);
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 50,
    missing: 0,
  });
  expect(saved.refreshed()).toEqual([...ids.slice(0, 50), ...ids.slice(100)]);
});

describe('a request that reaches the limit of 15 seconds', () => {
  const never = () => new Promise<Answer>(() => {});
  const idsIn = (path: string) =>
    new URLSearchParams(path.split('?')[1]).getAll('id');
  async function pass(milliseconds: number) {
    jest.advanceTimersByTime(milliseconds);
    for (let i = 0; i < 20; i++) await tick();
  }
  async function start(ids: string[]) {
    const saved = await setup(ids);
    const done = jest.fn();
    void refreshSavedEvents(saved.store, ids).then(done);
    await pass(0);
    return { ...saved, done };
  }
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
  });

  test('a slow link gets the same events in batches of 10, also for the rest', async () => {
    // More than 10 events do not arrive in time.
    const server = api({
      answer: (path) => (idsIn(path).length > 10 ? never() : undefined),
    });
    const ids = names(75);
    const { done, refreshed, write } = await start(ids);
    await pass(14_999);
    expect(server.paths).toHaveLength(1);
    await pass(1);
    expect(done).toHaveBeenCalledWith({ failures: 0, missing: 0 });
    expect(refreshed()).toEqual(ids);
    expect(server.paths.map((path) => idsIn(path).length)).toEqual([
      50, 10, 10, 10, 10, 10, 10, 10, 5,
    ]);
    expect(server.paths.slice(1).flatMap(idsIn)).toEqual(ids);
    expect(write).toHaveBeenCalledTimes(8);
    expect(jest.getTimerCount()).toBe(0);
  });

  test('a dead server ends the refresh after two limits with every event counted', async () => {
    const { paths } = api({ answer: never });
    const { store, done, refreshed } = await start(names(1000));
    await pass(15_000);
    store.toggle(snapshot('event:900')); // no longer saved, so not counted
    await pass(14_999);
    expect(done).not.toHaveBeenCalled();
    await pass(1);
    expect(done).toHaveBeenCalledWith({ failures: 999, missing: 0 });
    expect(paths).toHaveLength(2);
    expect(refreshed()).toEqual([]);
    expect(jest.getTimerCount()).toBe(0);
  });

  test('events read before the server died stay, and earlier failures count once', async () => {
    api({
      gone: ['event:0'],
      answer: (_, count) => (count === 1 || count === 3 ? never() : undefined),
    });
    const ids = names(60);
    const { done, refreshed } = await start(ids);
    await pass(15_000);
    await pass(15_000);
    expect(done).toHaveBeenCalledWith({ failures: 51, missing: 1 });
    expect(refreshed()).toEqual(ids.slice(1, 10));
  });

  test('the second attempt respects taps, and the late first answer is dropped', async () => {
    const { paths, answers } = heldApi();
    const { store, done } = await start(names(12));
    store.toggle(snapshot('event:0')); // removed before the second attempt
    store.toggle(snapshot('event:1')); // saved again before it: refreshed now
    store.toggle(snapshot('event:1'));
    await pass(15_000);
    expect(idsIn(paths[1]!)).toEqual(names(11).slice(1));
    answers[0]!();
    await pass(0);
    expect(store.getSnapshot().entries['event:3']!.details).toBeNull();
    store.toggle(snapshot('event:2')); // removed during it
    store.toggle(snapshot('event:3')); // saved again during it
    store.toggle(snapshot('event:3'));
    answers[1]!();
    await pass(0);
    answers[2]!();
    await pass(0);
    expect(done).toHaveBeenCalledWith({ failures: 0, missing: 0 });
    const { entries } = store.getSnapshot();
    expect(entries['event:0']).toBeUndefined();
    expect(entries['event:1']!.details).not.toBeNull();
    expect(entries['event:2']).toBeUndefined();
    expect(entries['event:3']!.details).toBeNull();
    expect(entries['event:11']!.details).not.toBeNull();
  });

  test('up to 10 events are not asked for again: the request would be the same', async () => {
    const { paths } = api({ answer: never });
    const { done } = await start(names(10));
    await pass(15_000);
    expect(done).toHaveBeenCalledWith({ failures: 10, missing: 0 });
    expect(paths).toHaveLength(1);
  });
});

test.each([
  ['a missing event', 404, { error: { code: 'EVENT_NOT_FOUND', message: '' } }],
  ['a 404 that is not from the API', 404, '<html>'],
  ['a missing route', 404, { error: { code: 'NOT_FOUND', message: '' } }],
  ['an outage', 503, { error: { code: 'CATALOG_UNAVAILABLE', message: '' } }],
  ['a refused request', 400, { error: { code: 'NOT_FOUND', message: '' } }],
  ['an unknown answer', 200, { items: 'all' }],
])('%s costs one request and keeps the snapshots', async (_, status, body) => {
  const { paths } = api({ answer: async () => ({ status, body }) });
  const ids = names(3);
  const saved = await setup(ids);
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 3,
    missing: 0,
  });
  expect(paths).toHaveLength(1);
  expect(saved.refreshed()).toEqual([]);
});

test('choices made while a batch is on its way survive a restart', async () => {
  const { answers } = heldApi();
  const ids = names(4);
  const device = disk(ids);
  const store = await device.open();
  const result = refreshSavedEvents(store, ids);
  await tick();
  store.toggle(snapshot('event:0')); // removed
  store.toggle(snapshot('event:1')); // removed and saved again
  store.toggle(snapshot('event:1'));
  answers[0]!();
  await expect(result).resolves.toEqual({ failures: 0, missing: 0 });
  store.toggle(snapshot('event:2')); // removed after the answer
  store.toggle(snapshot('event:3')); // removed and saved again after it
  store.toggle(snapshot('event:3'));
  await store.settled();
  const restarted = await device.open();
  for (const { entries } of [store.getSnapshot(), restarted.getSnapshot()]) {
    expect(Object.keys(entries).sort()).toEqual(['event:1', 'event:3']);
    expect(entries['event:1']!.details).toBeNull();
    expect(entries['event:3']!.details).not.toBeNull();
  }
});

test('a second refresh waits for a first one that is never answered', async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate'] });
  const { paths, answers } = heldApi();
  const ids = names(3);
  const store = await disk(ids).open();
  const first = refreshSavedEvents(store, ids.slice(0, 1));
  const second = refreshSavedEvents(store, ids);
  await tick();
  expect(paths).toHaveLength(1);
  jest.advanceTimersByTime(15_000);
  await expect(first).resolves.toEqual({ failures: 1, missing: 0 });
  await tick();
  expect(paths).toHaveLength(2);
  answers[1]!();
  await expect(second).resolves.toEqual({ failures: 0, missing: 0 });
});

test('any order of taps, batches, failed writes and retries leaves the screen equal to the disk', async () => {
  // A fixed seed, so that a failure can be repeated.
  let seed = 7;
  const random = (limit: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % limit;
  };
  const ids = names(6);
  for (let round = 0; round < 200; round++) {
    const device = disk(ids.slice(0, 4));
    const store = await device.open();
    const reliable = round % 2 === 0;
    device.failWhen(() => !reliable && random(4) === 0);
    const wanted = new Map(ids.map((id, index) => [id, index < 4]));
    for (let step = 0; step < 12; step++) {
      const action = random(6);
      if (action < 2) {
        const id = ids[random(ids.length)]!;
        wanted.set(id, !store.getSnapshot().entries[id]);
        store.toggle(snapshot(id));
      } else if (action < 4) {
        const now = new Date(Date.UTC(2026, 1, 1, 0, random(60))).toISOString();
        const asked = ids.map((id) => ({
          snapshot: detailSnapshot(details(id), now),
          revision: store.revision(id),
        }));
        if (random(2)) await Promise.resolve();
        store.enrichAll(asked);
      } else if (action === 4) store.retry();
      else await store.settled();
    }
    await store.settled();
    const onDisk = async () => ({
      ...(await device.open()).getSnapshot().entries,
    });
    expect({ ...store.getSnapshot().entries }).toEqual(await onDisk());
    // Once the disk works again, one retry stores everything that is left.
    device.failWhen(() => false);
    store.retry();
    await store.settled();
    expect(store.getSnapshot().error).toBeNull();
    expect({ ...store.getSnapshot().entries }).toEqual(await onDisk());
    // Details never undo a tap that could be stored.
    for (const [id, saved] of reliable ? wanted : [])
      expect([round, id, !!store.getSnapshot().entries[id]]).toEqual([
        round,
        id,
        saved,
      ]);
  }
});
