import { localDatabase } from './local-database';
import type { SavedStorage } from './saved-store';
export function sqliteSavedStorage(): SavedStorage {
  const { initialize, run } = localDatabase(
    'mireqo_saved_migrations',
    'CREATE TABLE IF NOT EXISTS mireqo_saved_events (id TEXT PRIMARY KEY NOT NULL, snapshot TEXT NOT NULL)',
  );
  return {
    initialize,
    read: () =>
      run((db) =>
        db.getAllAsync<{ id: string; snapshot: string }>(
          'SELECT id, snapshot FROM mireqo_saved_events',
        ),
      ),
    write: (changes) =>
      run((db) =>
        db.withExclusiveTransactionAsync(async (tx) => {
          for (const { id, value } of changes)
            if (value)
              await tx.runAsync(
                'INSERT INTO mireqo_saved_events (id,snapshot) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET snapshot=excluded.snapshot',
                id,
                JSON.stringify(value),
              );
            else
              await tx.runAsync(
                'DELETE FROM mireqo_saved_events WHERE id = ?',
                id,
              );
        }),
      ),
  };
}
