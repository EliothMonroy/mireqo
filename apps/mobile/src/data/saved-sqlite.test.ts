import { openDatabaseAsync } from 'expo-sqlite';
import { sqliteSavedStorage } from './saved-sqlite';
import { summarySnapshot } from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
test('all changes of a write share one exclusive transaction, whose failure is reported', async () => {
  const transaction = {
    execAsync: jest.fn(async () => {}),
    getFirstAsync: jest.fn(async () => ({ version: 1 })),
    runAsync: jest.fn(async () => {}),
  };
  const db = {
    execAsync: jest.fn(async () => {}),
    withExclusiveTransactionAsync: jest.fn(async (work) => work(transaction)),
  };
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  const storage = sqliteSavedStorage();
  await storage.initialize();
  db.withExclusiveTransactionAsync.mockClear();
  const { area, demo } = context();
  const value = summarySnapshot(
    page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
    area,
    demo,
  );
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
