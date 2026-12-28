import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { serializeLocalIO } from './local-io';

/**
 * One adapter's table in `mireqo.db`, created once and recorded in the
 * adapter's own version table. Phones hold data under these names.
 */
export function localDatabase(versionTable: string, createTable: string) {
  let database: SQLiteDatabase | undefined;
  return {
    initialize: () =>
      serializeLocalIO(async () => {
        database ??= await openDatabaseAsync('mireqo.db');
        await database.withExclusiveTransactionAsync(async (transaction) => {
          await transaction.execAsync(
            `CREATE TABLE IF NOT EXISTS ${versionTable} (version INTEGER PRIMARY KEY NOT NULL)`,
          );
          const version = await transaction.getFirstAsync<{ version: number }>(
            `SELECT MAX(version) AS version FROM ${versionTable}`,
          );
          if ((version?.version ?? 0) < 1) {
            await transaction.execAsync(createTable);
            await transaction.runAsync(
              `INSERT INTO ${versionTable} (version) VALUES (?)`,
              1,
            );
          }
        });
      }),
    run: <T>(operation: (database: SQLiteDatabase) => Promise<T>) =>
      serializeLocalIO(async () => {
        if (!database) throw new Error('Local storage is not initialized');
        return operation(database);
      }),
  };
}
