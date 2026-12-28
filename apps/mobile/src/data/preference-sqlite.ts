import { localDatabase } from './local-database';

export interface PreferenceStorage {
  initialize(): Promise<void>;
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
}

/** Key/value preferences in a namespaced, versioned table. */
export function sqlitePreferences(): PreferenceStorage {
  const { initialize, run } = localDatabase(
    'mireqo_preference_migrations',
    'CREATE TABLE IF NOT EXISTS mireqo_preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
  );
  return {
    initialize,
    read: (key) =>
      run(async (db) => {
        const result = await db.getFirstAsync<{ value: string }>(
          'SELECT value FROM mireqo_preferences WHERE key = ?',
          key,
        );
        return result?.value ?? null;
      }),
    write: (key, value) =>
      run(async (db) => {
        await db.runAsync(
          'INSERT INTO mireqo_preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          key,
          value,
        );
      }),
  };
}
