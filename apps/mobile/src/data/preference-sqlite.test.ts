import { openDatabaseAsync } from 'expo-sqlite';
import { sqlitePreferences } from './preference-sqlite';
import { fakeTransaction } from '../test/stores';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
test('a phone that has the first version gets no further step, and writes are bound', async () => {
  const transaction = fakeTransaction(1);
  const db = {
    withExclusiveTransactionAsync: jest.fn(async (work) => work(transaction)),
    getFirstAsync: jest.fn(async () => ({ value: 'mexico-city' })),
    runAsync: jest.fn(async () => {}),
  };
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  const storage = sqlitePreferences();
  await storage.initialize();
  // Only the table of versions, which is made when it is missing.
  expect(transaction.execAsync).toHaveBeenCalledTimes(1);
  expect(transaction.runAsync).not.toHaveBeenCalled();
  expect(await storage.read('selected-area')).toBe('mexico-city');
  await storage.write('selected-area', 'coacalco');
  expect(db.runAsync).toHaveBeenCalledWith(
    expect.stringContaining('ON CONFLICT(key)'),
    'selected-area',
    'coacalco',
  );
});
test('fresh migration creates version once in a native exclusive transaction and propagates failure', async () => {
  const transaction = fakeTransaction(null);
  const db = {
    withExclusiveTransactionAsync: jest.fn(async (work) => work(transaction)),
  };
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  const storage = sqlitePreferences();
  await storage.initialize();
  expect(transaction.execAsync).toHaveBeenCalledWith(
    expect.stringContaining('mireqo_preferences (key TEXT PRIMARY KEY'),
  );
  expect(transaction.runAsync).toHaveBeenCalledWith(
    expect.stringContaining('INSERT INTO mireqo_preference_migrations'),
    1,
  );
  transaction.execAsync.mockRejectedValueOnce(new Error('disk unavailable'));
  await expect(storage.initialize()).rejects.toThrow('disk unavailable');
});
