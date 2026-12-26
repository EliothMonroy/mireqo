import { Appearance } from 'react-native';
import { createAppearance, parseAppearance } from './appearance';

let apply: jest.SpyInstance;
beforeEach(() => {
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});
afterEach(() => apply.mockRestore());

function memory(initial?: string) {
  const values = new Map<string, string>(
    initial === undefined ? [] : [['appearance', initial]],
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

test('missing or unknown stored values follow the phone without a call', async () => {
  for (const value of ['{broken', 'null', '"dark"', '["blue"]', '[]'])
    expect(parseAppearance(value)).toEqual([]);
  for (const value of [undefined, '["blue"]', '["system"]']) {
    const store = createAppearance(memory(value));
    await store.hydrate();
    expect(store.choice()).toBe('system');
  }
  expect(apply).not.toHaveBeenCalled();
});
test('each choice is applied at once, kept after a restart and undone by system', async () => {
  const storage = memory();
  const store = createAppearance(storage);
  await store.hydrate();
  store.choose('dark');
  expect(apply).toHaveBeenLastCalledWith('dark');
  store.choose('light');
  expect(apply).toHaveBeenLastCalledWith('light');
  await store.settled();
  apply.mockClear();
  const restarted = createAppearance(storage);
  await restarted.hydrate();
  expect(restarted.choice()).toBe('light');
  expect(apply.mock.calls).toEqual([['light']]);
  restarted.choose('system');
  expect(apply).toHaveBeenLastCalledWith('unspecified');
  await restarted.settled();
  expect(storage.values.get('appearance')).toBe('["system"]');
});
test('the stored choice is already applied when others hear it has loaded', async () => {
  const store = createAppearance(memory('["dark"]'));
  const seen: number[] = [];
  store.subscribe(() => {
    if (!store.getSnapshot().hydrating) seen.push(apply.mock.calls.length);
  });
  await store.hydrate();
  expect(seen).toEqual([1]);
});
test('a failed save still applies and can be retried', async () => {
  const storage = memory();
  storage.write.mockRejectedValueOnce(new Error('disk full'));
  const store = createAppearance(storage);
  await store.hydrate();
  store.choose('dark');
  await store.settled();
  expect(store.choice()).toBe('dark');
  expect(store.getSnapshot().error).toMatch(/could not be saved/);
  store.retry();
  await store.settled();
  expect(store.getSnapshot().error).toBeNull();
  expect(storage.values.get('appearance')).toBe('["dark"]');
});
test('a choice made after a failed read wins over the stored one on retry', async () => {
  const storage = memory('["dark"]');
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const store = createAppearance(storage);
  await store.hydrate();
  expect(store.getSnapshot().error).toMatch(/could not be restored/);
  store.choose('light');
  expect(storage.write).not.toHaveBeenCalled();
  store.retry();
  await store.hydrate();
  await store.settled();
  expect(store.choice()).toBe('light');
  expect(storage.values.get('appearance')).toBe('["light"]');
});
test('rapid choices with slow and failing writes end on the last choice', async () => {
  const storage = memory();
  const pending: ((failed: boolean) => void)[] = [];
  storage.write.mockImplementation(
    (key, value) =>
      new Promise<void>((resolve, reject) => {
        pending.push((failed) => {
          if (failed) return reject(new Error('disk full'));
          storage.values.set(key, value);
          resolve();
        });
      }),
  );
  const store = createAppearance(storage);
  await store.hydrate();
  for (const next of ['dark', 'light', 'system', 'dark', 'system'] as const)
    store.choose(next);
  expect(apply.mock.calls.flat()).toEqual([
    'dark',
    'light',
    'unspecified',
    'dark',
    'unspecified',
  ]);
  // Earlier writes fail or succeed late; only the last one is reported.
  for (const failed of [true, false, true, false, false]) {
    await new Promise(setImmediate);
    pending.shift()!(failed);
    await new Promise(setImmediate);
    expect(store.getSnapshot().error).toBeNull();
  }
  await store.settled();
  expect(store.choice()).toBe('system');
  expect(storage.values.get('appearance')).toBe('["system"]');
  expect(apply).toHaveBeenCalledTimes(5);
});
test('choices made while loading, or while loads keep failing, are kept', async () => {
  const storage = memory('["dark"]');
  storage.initialize.mockRejectedValueOnce(new Error('unavailable'));
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const store = createAppearance(storage);
  const first = store.hydrate();
  store.choose('light');
  await first;
  store.retry(); // initialize succeeds, read fails
  await store.hydrate();
  expect(store.getSnapshot().error).toMatch(/could not be restored/);
  store.choose('system');
  expect(storage.write).not.toHaveBeenCalled();
  store.retry();
  await store.hydrate();
  await store.settled();
  expect(store.choice()).toBe('system');
  expect(apply.mock.calls.flat()).toEqual(['light', 'unspecified']);
  expect([...storage.values]).toEqual([['appearance', '["system"]']]);
});
