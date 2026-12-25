import { openDatabaseAsync } from 'expo-sqlite';
import { sqliteAreaStorage } from './area-sqlite';
import { sqlitePreferences } from './preference-sqlite';
import { createRecentSearches, parseRecentSearches } from './recent-searches';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

function memory(initial?: string) {
  const values = new Map<string, string>(
    initial === undefined ? [] : [['recent-searches', initial]],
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

test('history survives a restart with individual removal and clearing', async () => {
  const storage = memory();
  const store = createRecentSearches(storage);
  await store.hydrate();
  store.add('jazz');
  store.add('  Música  ');
  await store.settled();
  const restarted = createRecentSearches(storage);
  await restarted.hydrate();
  expect(restarted.getSnapshot().items).toEqual(['Música', 'jazz']);
  restarted.remove('musica');
  await restarted.settled();
  expect(storage.values.get('recent-searches')).toBe('["jazz"]');
  restarted.clear();
  await restarted.settled();
  expect(storage.values.get('recent-searches')).toBe('[]');
});
test('corrupt stored values are dropped without failing', async () => {
  expect(parseRecentSearches('not json')).toEqual([]);
  expect(parseRecentSearches('{"a":1}')).toEqual([]);
  expect(parseRecentSearches('null')).toEqual([]);
  expect(
    parseRecentSearches('[1,null,"a","jazz","  Jazz ","art show"]'),
  ).toEqual(['jazz', 'art show']);
  const store = createRecentSearches(memory('{broken'));
  await store.hydrate();
  expect(store.getSnapshot()).toEqual({
    items: [],
    hydrating: false,
    error: null,
  });
});
test('a failed write is reported and the latest history is retried', async () => {
  const storage = memory();
  storage.write.mockRejectedValueOnce(new Error('disk full'));
  const store = createRecentSearches(storage);
  await store.hydrate();
  store.add('jazz');
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['jazz']);
  expect(store.getSnapshot().error).toMatch(/could not be saved/);
  store.retry();
  await store.settled();
  expect(store.getSnapshot().error).toBeNull();
  expect(storage.values.get('recent-searches')).toBe('["jazz"]');
});
test('a failed read keeps new searches and never overwrites stored history', async () => {
  const storage = memory('["market"]');
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const store = createRecentSearches(storage);
  await store.hydrate();
  expect(store.getSnapshot().error).toMatch(/could not be restored/);
  store.add('jazz');
  expect(store.getSnapshot().items).toEqual(['jazz']);
  expect(storage.write).not.toHaveBeenCalled();
  store.retry();
  await store.hydrate();
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['jazz', 'market']);
  expect(storage.values.get('recent-searches')).toBe('["jazz","market"]');
});
test('recent searches and the selected area share one table under separate keys', async () => {
  const rows = new Map<string, string>();
  const transaction = {
    execAsync: jest.fn(async () => {}),
    getFirstAsync: jest.fn(async () => ({ version: 1 })),
    runAsync: jest.fn(async () => {}),
  };
  jest.mocked(openDatabaseAsync).mockResolvedValue({
    withExclusiveTransactionAsync: async (
      work: (value: typeof transaction) => Promise<void>,
    ) => work(transaction),
    getFirstAsync: async (_sql: string, key: string) =>
      rows.has(key) ? { value: rows.get(key) } : null,
    runAsync: async (_sql: string, key: string, value: string) => {
      rows.set(key, value);
    },
  } as never);
  const preferences = sqlitePreferences();
  const area = sqliteAreaStorage(preferences);
  const recents = createRecentSearches(preferences);
  await area.initialize();
  await recents.hydrate();
  await area.write('coacalco');
  recents.add('jazz');
  await recents.settled();
  expect(await area.read()).toBe('coacalco');
  expect([...rows.keys()].sort()).toEqual(['recent-searches', 'selected-area']);
  expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
});
