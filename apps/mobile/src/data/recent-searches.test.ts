import { openDatabaseAsync } from 'expo-sqlite';
import { createAreaPreference } from './area-preference';
import { sqlitePreferences } from './preference-sqlite';
import { createRecentSearches, parseRecentSearches } from './recent-searches';
import { fakeTransaction, memory } from '../test/stores';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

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
test('unusable stored searches are dropped, keeping newest first', () => {
  expect(
    parseRecentSearches([1, null, 'a', 'jazz', '  Jazz ', 'art show']),
  ).toEqual(['jazz', 'art show']);
  // Too long, empty or of another kind; and only the newest are kept.
  const many = Array.from({ length: 5000 }, (_, index) => `search ${index}`);
  expect(
    parseRecentSearches(['x'.repeat(81), '  ', { q: 'jazz' }, ...many]),
  ).toEqual(many.slice(0, 8));
});
test('a failed read and a failed write are reported and can be retried', async () => {
  const storage = memory();
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  storage.write.mockRejectedValueOnce(new Error('disk full'));
  const store = createRecentSearches(storage);
  await store.hydrate();
  expect(store.getSnapshot().error).toMatch(/could not be restored/);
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
test('recent searches and the selected area share one table under separate keys', async () => {
  const rows = new Map<string, string>();
  const transaction = fakeTransaction(1);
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
  const area = createAreaPreference(preferences);
  const recents = createRecentSearches(preferences);
  await area.hydrate();
  await recents.hydrate();
  area.select('coacalco');
  recents.add('jazz');
  await recents.settled();
  expect(rows.get('selected-area')).toBe('coacalco');
  expect([...rows.keys()].sort()).toEqual(['recent-searches', 'selected-area']);
  expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
});
