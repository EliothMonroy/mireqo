import { openDatabaseAsync } from 'expo-sqlite';
import { sqlitePreferences } from './preference-sqlite';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

function database(version: number | null) {
  const transaction = {
    execAsync: jest.fn(async (_: string) => {}),
    getFirstAsync: jest.fn(async () => ({ version })),
    runAsync: jest.fn(async () => {}),
  };
  const db = {
    withExclusiveTransactionAsync: jest.fn(
      async (work: (tx: typeof transaction) => Promise<void>) =>
        work(transaction),
    ),
    getFirstAsync: jest.fn(async () => null),
  };
  jest.mocked(openDatabaseAsync).mockReset();
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  return { db, transaction };
}
const together = (preferences: ReturnType<typeof sqlitePreferences>) =>
  Promise.allSettled(Array.from({ length: 5 }, () => preferences.initialize()));

test('preferences that load together share one setup, which still migrates a new phone', async () => {
  const { db, transaction } = database(null);
  const preferences = sqlitePreferences();
  const results = await together(preferences);
  expect(results.every(({ status }) => status === 'fulfilled')).toBe(true);
  expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
  expect(db.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
  expect(transaction.execAsync).toHaveBeenCalledWith(
    expect.stringContaining('CREATE TABLE IF NOT EXISTS mireqo_preferences'),
  );
  expect(transaction.runAsync).toHaveBeenCalledTimes(1);
  expect(await preferences.read('selected-area')).toBeNull();
});

test('after a failed setup the next preference tries, and a retry can succeed', async () => {
  const { db } = database(1);
  const open = jest.mocked(openDatabaseAsync);
  open.mockRejectedValueOnce(new Error('locked'));
  const preferences = sqlitePreferences();
  expect((await together(preferences)).map(({ status }) => status)).toEqual([
    'rejected',
    'fulfilled',
    'fulfilled',
    'fulfilled',
    'fulfilled',
  ]);
  expect(db.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);

  const broken = sqlitePreferences();
  for (let i = 0; i < 5; i++) open.mockRejectedValueOnce(new Error('locked'));
  expect(
    (await together(broken)).every(({ status }) => status === 'rejected'),
  ).toBe(true);
  await broken.initialize();
  expect(db.withExclusiveTransactionAsync).toHaveBeenCalledTimes(2);
});
