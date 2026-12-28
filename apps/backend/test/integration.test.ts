import {
  verifyDetailsUpgrade,
  verifyEventDetails,
} from './event-details-integration.ts';
import { verifyDiscovery } from './discovery-integration.ts';
import { verifyCatalog } from './catalog-integration.ts';
import { verifySearch } from './search-integration.ts';
import {
  verifyCatalogEquality,
  verifyQueryCost,
} from './catalog-queries-integration.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { sql, type Kysely } from 'kysely';
import { connect, ready, type Database } from '../src/db/database.ts';
import { connectForTest } from './connect.ts';
import { migrate } from '../src/db/migrations.ts';
import { requireTestTarget, testUrl, developmentUrl } from '../src/config.ts';
import { runJob, type Job } from '../src/worker/jobs.ts';
import { createApp } from '../src/app.ts';
import { snapshot } from './support.ts';

// Counts its runs in the table made for it; a failing run must not count.
function fixtureJob(fail = false, source = 'fixture:worker'): Job {
  return {
    source,
    async run(db) {
      await db
        .insertInto('fixture_state')
        .values({ source, executions: 1 })
        .onConflict((oc) =>
          oc
            .column('source')
            .doUpdateSet({ executions: sql`fixture_state.executions + 1` }),
        )
        .execute();
      if (fail) throw new Error('Intentional fixture failure');
    },
  };
}
// Each change is undone, so the tables stay as they were.
async function verifyReadiness(db: Kysely<Database>) {
  const readyAfter = async (change: string) => {
    const trx = await db.startTransaction().execute();
    try {
      await sql.raw(change).execute(trx);
      await ready(trx);
    } finally {
      await trx.rollback().execute();
    }
  };
  const needed = {
    import_runs: ['id'],
    browse_areas: ['id'],
    catalog_events: ['id', 'details', 'search_text'],
    catalog_source_records: ['event_id'],
  };
  await readyAfter(`truncate ${Object.keys(needed).join()}`);
  // The codes are: undefined table, undefined column, undefined function.
  for (const [table, columns] of Object.entries(needed)) {
    await assert.rejects(readyAfter(`drop table ${table} cascade`), {
      code: '42P01',
    });
    // Renamed, because dropping `details` would take `search_text` with it.
    for (const column of columns)
      await assert.rejects(
        readyAfter(`alter table ${table} rename column ${column} to gone`),
        { code: '42703' },
        `${table}.${column}`,
      );
  }
  await assert.rejects(readyAfter('drop extension postgis cascade'), {
    code: '42883',
  });
  await ready(db);
}
test('real PostGIS, migrations, isolation, imports and process-loss recovery', async () => {
  const url = requireTestTarget(process.env.TEST_DATABASE_URL ?? testUrl);
  const db = connectForTest(url);
  const dev = connectForTest(developmentUrl);
  try {
    const developmentBefore = await snapshot(dev);
    await sql`drop schema public cascade`.execute(db);
    await sql`create schema public`.execute(db);
    await assert.rejects(() => ready(db));
    await migrate(db, '001_import_runs');
    const sentinel = await db
      .insertInto('import_runs')
      .values({
        source: 'sentinel',
        status: 'succeeded',
        finished_at: new Date(),
        error_code: null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    await migrate(db, '002_fixture_state');
    await assert.rejects(() => ready(db));
    await verifyDetailsUpgrade(db, url);
    await verifyReadiness(db);
    assert.ok(
      await db
        .selectFrom('import_runs')
        .selectAll()
        .where('id', '=', sentinel.id)
        .executeTakeFirst(),
    );
    await verifyEventDetails(db, url);
    await verifyDiscovery(db, url);
    await verifySearch(db, url);
    await verifyCatalogEquality(db, url);
    await verifyQueryCost(db, url);
    await verifyCatalog(db, url);
    assert.equal(await runJob(db, fixtureJob()), 'succeeded');
    assert.equal(await runJob(db, fixtureJob()), 'succeeded');
    assert.equal(await runJob(db, fixtureJob(true)), 'failed');
    assert.equal(
      (
        await db
          .selectFrom('fixture_state')
          .select('executions')
          .where('source', '=', 'fixture:worker')
          .executeTakeFirstOrThrow()
      ).executions,
      2,
    );
    assert.equal(await runJob(db, fixtureJob()), 'succeeded');
    const outcomes = await db
      .selectFrom('import_runs')
      .selectAll()
      .where('source', '=', 'fixture:worker')
      .orderBy('id')
      .execute();
    assert.deepEqual(
      outcomes.map((run) => [run.status, run.error_code]),
      [
        ['succeeded', null],
        ['succeeded', null],
        ['failed', 'JOB_FAILED'],
        ['succeeded', null],
      ],
    );
    assert.ok(outcomes.every((run) => run.finished_at instanceof Date));
    // The saved data and the recorded success are kept together or not at all.
    await sql`create function refuse_success() returns trigger language plpgsql as $$ begin raise 'refused'; end $$`.execute(
      db,
    );
    await sql`create trigger refuse_success before update on import_runs for each row when (new.status = 'succeeded') execute function refuse_success()`.execute(
      db,
    );
    const unrecorded = 'fixture:unrecorded';
    assert.equal(await runJob(db, fixtureJob(false, unrecorded)), 'failed');
    assert.equal(
      await db
        .selectFrom('fixture_state')
        .selectAll()
        .where('source', '=', unrecorded)
        .executeTakeFirst(),
      undefined,
    );
    await sql`drop function refuse_success cascade`.execute(db);
    const child = spawn(process.execPath, ['test/lock-child.ts'], {
      env: { ...process.env, TEST_DATABASE_URL: url },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const ended = new Promise<void>((resolve) => {
      child.once('exit', () => resolve());
      child.once('error', () => resolve());
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Lock child timeout')),
          60000,
        );
        child.stdout.once('data', (data) => {
          clearTimeout(timer);
          assert.match(String(data), /LOCKED/);
          resolve();
        });
        child.once('error', reject);
        void ended.then(() => {
          clearTimeout(timer);
          reject(new Error('Lock child ended before it held the lock'));
        });
      });
      assert.equal(
        await runJob(db, fixtureJob(false, 'fixture:crash')),
        'skipped',
      );
      assert.equal(
        await runJob(db, fixtureJob(false, 'fixture:independent')),
        'succeeded',
      );
    } finally {
      child.kill('SIGKILL');
      await ended;
    }
    let recovery = 'skipped';
    for (let attempt = 0; attempt < 300 && recovery === 'skipped'; attempt++) {
      recovery = await runJob(db, fixtureJob(false, 'fixture:crash'));
      if (recovery === 'skipped')
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(recovery, 'succeeded');
    const recovered = await db
      .selectFrom('import_runs')
      .select('status')
      .where('source', '=', 'fixture:crash')
      .orderBy('id')
      .execute();
    assert.deepEqual(
      recovered.map((r) => r.status),
      ['interrupted', 'succeeded'],
    );
    const unavailable = connect(url.replace('54330', '54331'));
    const bad = await createApp(() => ready(unavailable));
    const start = Date.now();
    assert.equal((await bad.inject('/v1/ready')).statusCode, 503);
    assert.ok(Date.now() - start < 5000);
    assert.equal((await bad.inject('/v1/health')).statusCode, 200);
    await bad.close();
    await unavailable.destroy();
    assert.deepEqual(await snapshot(dev), developmentBefore);
  } finally {
    await db.destroy();
    await dev.destroy();
  }
});
