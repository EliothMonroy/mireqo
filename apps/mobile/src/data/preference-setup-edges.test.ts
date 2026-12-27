import { openDatabaseAsync } from 'expo-sqlite';
import { createAreaPreference } from './area-preference';
import { sqliteAreaStorage } from './area-sqlite';
import { createInterests } from './interests';
import { sqlitePreferences } from './preference-sqlite';
import { createRecentSearches } from './recent-searches';
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

// A new phone: tables exist only after a transaction creates them, and a failed
// transaction leaves nothing. `failures` is how many transactions fail first.
function newPhone(failures = 0) {
  let tables = new Set<string>();
  const rows = new Map<string, string>();
  const log: string[] = [];
  const need = (table: string) => {
    if (!tables.has(table)) throw new Error(`no such table: ${table}`);
  };
  const db = {
    async withExclusiveTransactionAsync(
      work: (tx: unknown) => Promise<void>,
    ): Promise<void> {
      log.push('setup');
      const before = new Set(tables);
      try {
        await work({
          execAsync: async (sql: string) => {
            tables.add(/EXISTS (\w+)/.exec(sql)![1]!);
          },
          getFirstAsync: async () => {
            need('mireqo_preference_migrations');
            return { version: tables.has('done') ? 1 : null };
          },
          runAsync: async () => {
            if (failures-- > 0) throw new Error('disk full');
            tables.add('done');
          },
        });
      } catch (error) {
        tables = before;
        throw error;
      }
    },
    async getFirstAsync(_: string, key: string) {
      need('mireqo_preferences');
      log.push(`read ${key}`);
      const value = rows.get(key);
      return value === undefined ? null : { value };
    },
    async runAsync(_: string, key: string, value: string) {
      need('mireqo_preferences');
      log.push(`write ${key}`);
      rows.set(key, value);
    },
  };
  jest.mocked(openDatabaseAsync).mockReset();
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  const keyValues = sqlitePreferences();
  return {
    log,
    rows,
    area: createAreaPreference(sqliteAreaStorage(keyValues)),
    recents: createRecentSearches(keyValues),
    interests: createInterests(keyValues),
  };
}

test('a choice made before the first setup ends is stored after it', async () => {
  const { log, rows, area, recents, interests } = newPhone();
  const loading = [area, recents, interests].map((store) => store.hydrate());
  interests.toggle('music');
  await Promise.all(loading);
  await interests.settled();
  expect(log.filter((step) => step === 'setup')).toHaveLength(1);
  expect(log.indexOf('write interests')).toBeGreaterThan(
    log.indexOf('read interests'),
  );
  expect(rows.get('interests')).toContain('music');
  expect(interests.getSnapshot().error).toBeNull();
});

test('two stores that fail at once recover separately, without another setup for the others', async () => {
  const { log, rows, area, recents, interests } = newPhone(2);
  await Promise.all([area, recents, interests].map((s) => s.hydrate()));
  expect(area.getSnapshot().error).toMatch(/could not be restored/);
  expect(recents.getSnapshot().error).not.toBeNull();
  expect(interests.getSnapshot().error).toBeNull();
  expect(log.filter((step) => step === 'setup')).toHaveLength(3);
  area.retry();
  recents.retry();
  await Promise.all([area.hydrate(), recents.hydrate()]);
  expect(area.getSnapshot()).toMatchObject({ error: null, hydrating: false });
  expect(recents.getSnapshot().error).toBeNull();
  area.select('coacalco');
  await area.settled();
  expect(rows.get('selected-area')).toBe('coacalco');
});
