import { serializeLocalIO } from './local-io';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

export interface PreferenceStorage {
  initialize(): Promise<void>;
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
}

/** Key/value preferences in a namespaced, versioned table. */
export function sqlitePreferences(): PreferenceStorage {
  let database: SQLiteDatabase | undefined;
  let setups = 0;
  function db() {
    if (!database) throw new Error('Preferences are not initialized');
    return database;
  }
  return {
    async initialize() {
      const known = setups;
      return serializeLocalIO(async () => {
        // Preferences that load together share the first setup that succeeds.
        if (setups !== known) return;
        database ??= await openDatabaseAsync('mireqo.db');
        await database.withExclusiveTransactionAsync(async (transaction) => {
          await transaction.execAsync(
            'CREATE TABLE IF NOT EXISTS mireqo_preference_migrations (version INTEGER PRIMARY KEY NOT NULL)',
          );
          const version = await transaction.getFirstAsync<{ version: number }>(
            'SELECT MAX(version) AS version FROM mireqo_preference_migrations',
          );
          if ((version?.version ?? 0) < 1) {
            await transaction.execAsync(
              'CREATE TABLE IF NOT EXISTS mireqo_preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
            );
            await transaction.runAsync(
              'INSERT INTO mireqo_preference_migrations (version) VALUES (?)',
              1,
            );
          }
        });
        setups++;
      });
    },
    async read(key) {
      return serializeLocalIO(async () => {
        const result = await db().getFirstAsync<{ value: string }>(
          'SELECT value FROM mireqo_preferences WHERE key = ?',
          key,
        );
        return result?.value ?? null;
      });
    },
    async write(key, value) {
      return serializeLocalIO(async () => {
        await db().runAsync(
          'INSERT INTO mireqo_preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          key,
          value,
        );
      });
    },
  };
}
