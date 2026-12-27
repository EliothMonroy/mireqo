import { refreshSavedEvents } from './saved-refresh';
import {
  createSavedStore,
  type SavedChange,
  type SavedStorage,
} from './saved-store';
import {
  detailSnapshot,
  summarySnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
import { tick } from '../test/reminders-fixtures';

const ctx = context();
const base = page({ areaId: 'coacalco', context: 'x', date: 'default' })
  .items[0]!;
const captured = '2026-01-01T00:00:00.000Z';
const summary = (id: string): EventSnapshot =>
  summarySnapshot({ ...base, id }, ctx.area, ctx.demo, captured);
const details = (id: string) => ({
  event: { ...base, id },
  area: ctx.area,
  demo: ctx.demo,
  details: {
    endsAt: null,
    description: 'Fresh',
    address: null,
    externalUrl: null,
  },
});
const names = (count: number) =>
  Array.from({ length: count }, (_, index) => `event:${index}`);

/** A disk that survives a restart and stores all the changes or none. */
function disk(ids: string[]) {
  const rows = new Map(ids.map((id) => [id, JSON.stringify(summary(id))]));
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
    storage,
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

type Reply = { status?: number; body: unknown };
/** Every request waits until the test answers it. */
function heldApi() {
  const requests: { path: string; answer: (reply?: Reply) => void }[] = [];
  globalThis.fetch = jest.fn(
    (url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
        const { pathname, search } = new URL(url);
        requests.push({
          path: pathname,
          answer: (reply) => {
            const ids = new URLSearchParams(search).getAll('id');
            const { status = 200, body } = reply ?? {
              body: search
                ? { items: ids.map(details), missing: [] }
                : details(decodeURIComponent(pathname.split('/').at(-1)!)),
            };
            resolve({
              ok: status === 200,
              status,
              json: async () =>
                typeof body === 'string' ? JSON.parse(body) : body,
            });
          },
        });
      }),
  ) as unknown as typeof fetch;
  return requests;
}
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.useRealTimers();
});

test('choices made while a batch is on its way survive a restart', async () => {
  const requests = heldApi();
  const ids = names(4);
  const device = disk(ids);
  const store = await device.open();
  const result = refreshSavedEvents(store, ids);
  await tick();
  store.toggle(summary('event:0')); // removed
  store.toggle(summary('event:1')); // removed and saved again
  store.toggle(summary('event:1'));
  requests[0]!.answer();
  await expect(result).resolves.toEqual({ failures: 0, missing: 0 });
  store.toggle(summary('event:2')); // removed after the answer
  store.toggle(summary('event:3')); // removed and saved again after it
  store.toggle(summary('event:3'));
  await store.settled();
  const restarted = await device.open();
  for (const { entries } of [store.getSnapshot(), restarted.getSnapshot()]) {
    expect(Object.keys(entries).sort()).toEqual(['event:1', 'event:3']);
    expect(entries['event:1']!.details).toBeNull();
    expect(entries['event:3']!.details).not.toBeNull();
  }
});

test.each([
  ['a 404 page of a proxy', 404, '<html>'],
  ['a 404 of another service', 404, { error: 'not found' }],
  ['a server error', 500, { error: { code: 'NOT_FOUND', message: '' } }],
  ['an outage', 503, '<html>'],
  ['invalid JSON', 200, '{"items":['],
])('%s costs one request for each batch', async (_, status, body) => {
  const requests = heldApi();
  const ids = names(200);
  const store = await disk(ids).open();
  const result = refreshSavedEvents(store, ids);
  for (let index = 0; index < 4; index++) {
    await tick();
    requests[index]!.answer({ status, body });
  }
  await expect(result).resolves.toEqual({ failures: 200, missing: 0 });
  expect(requests).toHaveLength(4);
});

test('an endpoint that disappears during a refresh keeps the batches already read', async () => {
  const requests = heldApi();
  const ids = names(52);
  const store = await disk(ids).open();
  const result = refreshSavedEvents(store, ids);
  await tick();
  requests[0]!.answer();
  await tick();
  requests[1]!.answer({
    status: 404,
    body: { error: { code: 'NOT_FOUND', message: 'Route not found' } },
  });
  await tick();
  store.toggle(summary('event:51')); // removed before it is asked again
  requests[2]!.answer();
  await expect(result).resolves.toEqual({ failures: 0, missing: 0 });
  expect(requests.map(({ path }) => path)).toEqual([
    '/v1/event-details',
    '/v1/event-details',
    '/v1/events/event%3A50',
  ]);
  expect(Object.keys(store.getSnapshot().entries)).toHaveLength(51);
});

test('a second refresh waits for a first one that is never answered', async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate'] });
  const requests = heldApi();
  const ids = names(3);
  const store = await disk(ids).open();
  const first = refreshSavedEvents(store, ids.slice(0, 1));
  const second = refreshSavedEvents(store, ids);
  await tick();
  expect(requests).toHaveLength(1);
  jest.advanceTimersByTime(15_000);
  await expect(first).resolves.toEqual({ failures: 1, missing: 0 });
  await tick();
  expect(requests).toHaveLength(2);
  requests[1]!.answer();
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
        store.toggle(summary(id));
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
