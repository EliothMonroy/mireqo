import { openDatabaseAsync } from 'expo-sqlite';
import { sqliteSavedStorage } from './saved-sqlite';
import { savedEvent } from '../test/discovery-fixtures';
import { fakeTransaction } from '../test/stores';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
test('all changes of a write share one exclusive transaction, whose failure is reported', async () => {
  const transaction = fakeTransaction(1);
  const db = {
    withExclusiveTransactionAsync: jest.fn(async (work) => work(transaction)),
  };
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  const storage = sqliteSavedStorage();
  await storage.initialize();
  db.withExclusiveTransactionAsync.mockClear();
  const value = savedEvent();
  const changes = [
    { id: 'one', value },
    { id: 'two', value },
    { id: 'three', value: null },
  ];
  await storage.write(changes);
  expect(db.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
  expect(transaction.runAsync.mock.calls).toEqual([
    [expect.stringContaining('INSERT'), 'one', JSON.stringify(value)],
    [expect.stringContaining('INSERT'), 'two', JSON.stringify(value)],
    [expect.stringContaining('DELETE'), 'three'],
  ]);
  transaction.runAsync.mockRejectedValueOnce(new Error('full'));
  await expect(storage.write(changes)).rejects.toThrow('full');
});
test('a fresh phone gets the saved table once, under its own version', async () => {
  const transaction = fakeTransaction(null);
  jest.mocked(openDatabaseAsync).mockResolvedValue({
    withExclusiveTransactionAsync: async (
      work: (value: typeof transaction) => Promise<void>,
    ) => work(transaction),
  } as never);
  await sqliteSavedStorage().initialize();
  expect(transaction.execAsync).toHaveBeenLastCalledWith(
    expect.stringContaining('mireqo_saved_events (id TEXT PRIMARY KEY'),
  );
  expect(transaction.runAsync.mock.calls).toEqual([
    [expect.stringContaining('INSERT INTO mireqo_saved_migrations'), 1],
  ]);
});
