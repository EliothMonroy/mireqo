import { refreshSavedEvents } from './saved-refresh';
import { createSavedStore, type SavedStorage } from './saved-store';
import { summarySnapshot, type EventSnapshot } from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
import { tick } from '../test/reminders-fixtures';

const ctx = context();
const base = page({ areaId: 'coacalco', context: 'x', date: 'default' })
  .items[0]!;
const snapshot = (id: string): EventSnapshot =>
  summarySnapshot(
    { ...base, id, title: id },
    ctx.area,
    ctx.demo,
    '2026-01-01T00:00:00.000Z',
  );
const names = (count: number) =>
  Array.from({ length: count }, (_, index) => `event:${index}`);
const details = (id: string) => ({
  event: { ...base, id, title: `${id} updated` },
  area: ctx.area,
  demo: ctx.demo,
  details: {
    endsAt: null,
    description: 'Fresh',
    address: null,
    externalUrl: null,
  },
});

type Answer = { status?: number; body: unknown };
const batchPath = '/v1/event-details?';
/** The API: `gone` events are not in its catalog, `invalid` ones break the contract. */
function api({
  gone = [] as string[],
  invalid = [] as string[],
  batch = true,
  answer = undefined as
    ((path: string, count: number) => Promise<Answer> | undefined) | undefined,
} = {}) {
  const paths: string[] = [];
  const found = (id: string) =>
    invalid.includes(id) ? { ...details(id), details: {} } : details(id);
  const reply = (path: string): Answer => {
    if (path.startsWith(batchPath)) {
      if (!batch)
        return {
          status: 404,
          body: { error: { code: 'NOT_FOUND', message: 'Route not found' } },
        };
      const ids = new URLSearchParams(path.split('?')[1]).getAll('id');
      return {
        body: {
          items: ids.filter((id) => !gone.includes(id)).map(found),
          missing: ids.filter((id) => gone.includes(id)),
        },
      };
    }
    const id = decodeURIComponent(path.replace('/v1/events/', ''));
    return gone.includes(id)
      ? {
          status: 404,
          body: { error: { code: 'EVENT_NOT_FOUND', message: 'Not found' } },
        }
      : { body: found(id) };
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
async function savedStore(ids: string[]) {
  const write = jest.fn<Promise<void>, Parameters<SavedStorage['write']>>(
    async () => {},
  );
  const store = createSavedStore({
    initialize: async () => {},
    read: async () =>
      ids.map((id) => ({ id, snapshot: JSON.stringify(snapshot(id)) })),
    write,
  });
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
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.useRealTimers();
});

test.each([
  [1, 1],
  [50, 1],
  [51, 2],
  [120, 3],
])(
  '%i saved events take %i requests, publications and transactions',
  async (count, batches) => {
    const { paths } = api();
    const ids = names(count);
    const saved = await savedStore(ids);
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
  const saved = await savedStore(ids);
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
  const saved = await savedStore(['event:0', 'event:1']);
  saved.store.toggle(snapshot('not/valid'));
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 1,
    missing: 0,
  });
  expect(paths).toEqual([`${batchPath}id=event:0&id=event:1`]);
  expect(saved.refreshed()).toEqual(['event:0', 'event:1']);
});

test('removing, saving again and later batches during a refresh keep the latest intent', async () => {
  let release = () => {};
  const server = api({
    answer: (path, count) =>
      count === 1
        ? new Promise((resolve) => {
            release = () => resolve(server.reply(path));
          })
        : undefined,
  });
  const ids = names(52);
  const saved = await savedStore(ids);
  const result = refreshSavedEvents(saved.store, ids);
  await tick();
  saved.store.toggle(snapshot('event:0')); // removed
  saved.store.toggle(snapshot('event:1')); // removed and saved again
  saved.store.toggle(snapshot('event:1'));
  saved.store.toggle(snapshot('event:50')); // removed before its batch starts
  release();
  await expect(result).resolves.toEqual({ failures: 0, missing: 0 });
  const { entries } = saved.store.getSnapshot();
  expect(entries['event:0']).toBeUndefined();
  expect(entries['event:1']!.details).toBeNull();
  expect(entries['event:50']).toBeUndefined();
  expect(entries['event:2']!.details).not.toBeNull();
  expect(server.paths[1]).toBe(`${batchPath}id=event:51`);
});

test('a dropped connection fails only its batch', async () => {
  api({
    answer: (_, count) =>
      count === 2 ? Promise.reject(new Error('connection lost')) : undefined,
  });
  const ids = names(200);
  const saved = await savedStore(ids);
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
    const saved = await savedStore(ids);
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
    const answers: (() => void)[] = [];
    const server = api({
      answer: (path) =>
        new Promise((resolve) => {
          answers.push(() => resolve(server.reply(path)));
        }),
    });
    const { store, done } = await start(names(12));
    store.toggle(snapshot('event:0')); // removed before the second attempt
    store.toggle(snapshot('event:1')); // saved again before it: refreshed now
    store.toggle(snapshot('event:1'));
    await pass(15_000);
    expect(idsIn(server.paths[1]!)).toEqual(names(11).slice(1));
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

  test('an older API that stops answering ends the refresh too', async () => {
    const { paths } = api({
      batch: false,
      answer: (_, count) => (count === 4 ? never() : undefined),
    });
    const { done, refreshed } = await start(names(60));
    await pass(15_000);
    expect(done).toHaveBeenCalledWith({ failures: 58, missing: 0 });
    expect(paths).toHaveLength(4);
    expect(refreshed()).toEqual(names(2));
  });
});

test('an API without the batch endpoint is asked for one event at a time', async () => {
  const { paths } = api({ batch: false, gone: ['event:1'] });
  const ids = names(60);
  const saved = await savedStore(ids);
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 1,
    missing: 1,
  });
  expect(saved.refreshed()).toHaveLength(59);
  expect(paths).toHaveLength(61);
  expect(paths.slice(1)).toEqual(
    ids.map((id) => `/v1/events/${encodeURIComponent(id)}`),
  );
});

test.each([
  ['a missing event', 404, { error: { code: 'EVENT_NOT_FOUND', message: '' } }],
  ['a 404 that is not from the API', 404, '<html>'],
  ['an outage', 503, { error: { code: 'CATALOG_UNAVAILABLE', message: '' } }],
  ['a refused request', 400, { error: { code: 'NOT_FOUND', message: '' } }],
  ['an unknown answer', 200, { items: 'all' }],
])('%s does not mean that the endpoint is missing', async (_, status, body) => {
  const { paths } = api({ answer: async () => ({ status, body }) });
  const ids = names(3);
  const saved = await savedStore(ids);
  await expect(refreshSavedEvents(saved.store, ids)).resolves.toEqual({
    failures: 3,
    missing: 0,
  });
  expect(paths).toHaveLength(1);
  expect(saved.refreshed()).toEqual([]);
});
