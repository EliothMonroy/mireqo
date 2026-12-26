import { createInterests, parseInterests } from './interests';

function memory(initial?: string) {
  const values = new Map<string, string>(
    initial === undefined ? [] : [['interests', initial]],
  );
  return {
    values,
    initialize: jest.fn(async () => {}),
    read: jest.fn(async (key: string) => values.get(key) ?? null),
    write: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
  };
}

test('choices survive a restart and can all be removed', async () => {
  const storage = memory();
  const store = createInterests(storage);
  await store.hydrate();
  store.toggle('art');
  store.toggle('music');
  await store.settled();
  const restarted = createInterests(storage);
  await restarted.hydrate();
  expect(restarted.getSnapshot().items).toEqual(['music', 'art']);
  restarted.toggle('art');
  restarted.toggle('music');
  await restarted.settled();
  expect(storage.values.get('interests')).toBe('[]');
});
test('unreadable or unknown stored values are dropped', async () => {
  for (const value of ['{broken', 'null', '{"a":1}'])
    expect(parseInterests(value)).toEqual([]);
  expect(parseInterests('["art","rock",7,"music","art"]')).toEqual([
    'music',
    'art',
  ]);
  const store = createInterests(memory('{broken'));
  await store.hydrate();
  expect(store.getSnapshot()).toEqual({
    items: [],
    hydrating: false,
    error: null,
  });
});
test('a tap made while loading keeps what the user saw, on top of stored choices', async () => {
  const storage = memory('["music","art"]');
  const store = createInterests(storage);
  const hydration = store.hydrate();
  // Music looked unchosen, so the tap means choosing it, not toggling it off.
  store.toggle('music');
  store.toggle('market');
  await hydration;
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['music', 'market', 'art']);
  expect(storage.values.get('interests')).toBe('["music","market","art"]');
});
test('a failed write keeps the choice, says so, and can be retried', async () => {
  const storage = memory();
  storage.write.mockRejectedValueOnce(new Error('disk full'));
  const store = createInterests(storage);
  await store.hydrate();
  store.toggle('art');
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['art']);
  expect(store.getSnapshot().error).toMatch(/could not be saved/);
  expect(store.restored()).toBe(true);
  store.retry();
  await store.settled();
  expect(store.getSnapshot().error).toBeNull();
  expect(storage.values.get('interests')).toBe('["art"]');
});
test('a failed read never overwrites stored choices and can be retried', async () => {
  const storage = memory('["market"]');
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const store = createInterests(storage);
  await store.hydrate();
  expect(store.getSnapshot().error).toMatch(/could not be restored/);
  expect(store.restored()).toBe(false);
  store.toggle('art');
  expect(storage.write).not.toHaveBeenCalled();
  store.retry();
  await store.hydrate();
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['market', 'art']);
});
test('fast taps over slow or failing writes leave the last choice on disk', async () => {
  const storage = memory();
  const releases: ((fail?: boolean) => void)[] = [];
  storage.write.mockImplementation(
    (key: string, value: string) =>
      new Promise<void>((resolve, reject) => {
        releases.push((fail) => {
          if (fail) return reject(new Error('disk full'));
          storage.values.set(key, value);
          resolve();
        });
      }),
  );
  const store = createInterests(storage);
  await store.hydrate();
  store.toggle('art');
  store.toggle('music');
  store.toggle('art');
  const next = async (fail?: boolean) => {
    while (!releases.length) await Promise.resolve();
    releases.shift()!(fail);
  };
  // Writes run one at a time; an earlier failure is not reported once a later
  // write holds the latest choice.
  await new Promise((done) => setTimeout(done, 0));
  expect(releases).toHaveLength(1);
  await next(true);
  await next();
  expect(store.getSnapshot().error).toBeNull();
  await next();
  await store.settled();
  expect(storage.values.get('interests')).toBe('["music"]');
  expect(store.getSnapshot()).toMatchObject({ items: ['music'], error: null });
});
test('a tap while a failed load is being retried is kept on top of stored ones', async () => {
  const storage = memory('["market"]');
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const store = createInterests(storage);
  await store.hydrate();
  store.toggle('art');
  store.retry();
  store.toggle('outdoors');
  await store.hydrate();
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['market', 'art', 'outdoors']);
  expect(storage.values.get('interests')).toBe('["market","art","outdoors"]');
});
