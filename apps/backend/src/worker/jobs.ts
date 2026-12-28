import { sql, type Kysely } from 'kysely';
import type { Database } from '../db/database.ts';
export interface Job {
  source: string;
  run: (db: Kysely<Database>) => Promise<void>;
}
export async function runJob(db: Kysely<Database>, job: Job) {
  // A dedicated connection owns the session lock until finally releases it. Never return a locked session to the pool.
  return db.connection().execute(async (connection) => {
    const lock = await sql<{
      locked: boolean;
    }>`select pg_try_advisory_lock(hashtextextended(${job.source},0)) as locked`.execute(
      connection,
    );
    if (!lock.rows[0]?.locked) return 'skipped';
    try {
      await connection
        .updateTable('import_runs')
        .set({
          status: 'interrupted',
          finished_at: new Date(),
          error_code: 'PROCESS_LOST',
        })
        .where('source', '=', job.source)
        .where('status', '=', 'running')
        .execute();
      const record = await connection
        .insertInto('import_runs')
        .values({
          source: job.source,
          status: 'running',
          finished_at: null,
          error_code: null,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      try {
        // One transaction, so that saved data is never recorded as failed.
        await connection.transaction().execute(async (tx) => {
          await job.run(tx);
          await tx
            .updateTable('import_runs')
            .set({ status: 'succeeded', finished_at: new Date() })
            .where('id', '=', record.id)
            .execute();
        });
        return 'succeeded';
      } catch {
        await connection
          .updateTable('import_runs')
          .set({
            status: 'failed',
            finished_at: new Date(),
            error_code: 'JOB_FAILED',
          })
          .where('id', '=', record.id)
          .execute();
        return 'failed';
      }
    } finally {
      await sql`select pg_advisory_unlock(hashtextextended(${job.source},0))`.execute(
        connection,
      );
    }
  });
}
