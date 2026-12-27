import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { sql, type Kysely } from 'kysely';
import {
  parseEventDetailsBatchResponse,
  parseEventDetailsResponse,
  parseEventsResponse,
  type EventSummary,
} from '@mireqo/contracts';
import { type Database, defaultTimeouts, ready } from '../src/db/database.ts';
import { migrate } from '../src/db/migrations.ts';
import { seedDemo } from '../src/db/demo.ts';
import { createCatalog } from '../src/catalog.ts';
import { createApp } from '../src/app.ts';

// Runs the real db:migrate program and keeps it waiting for the table longer than
// the API's statement timeout, as a slow rewrite of a filled table would.
async function migrateSlowly(db: Kysely<Database>, url: string) {
  let exit: Promise<unknown[]> | undefined;
  await db.transaction().execute(async (trx) => {
    await sql`lock table catalog_events in access share mode`.execute(trx);
    const program = spawn(
      process.execPath,
      [new URL('../src/db/cli.ts', import.meta.url).pathname, 'migrate'],
      { env: { ...process.env, DATABASE_URL: url }, stdio: 'ignore' },
    );
    exit = once(program, 'exit');
    for (;;) {
      const { rows } =
        await sql`select 1 from pg_locks where relation = 'catalog_events'::regclass and not granted`.execute(
          trx,
        );
      if (rows.length) break;
      assert.equal(program.exitCode, null, 'db:migrate ended before the lock');
      await sql`select pg_sleep(0.05)`.execute(trx);
    }
    await sql`select pg_sleep(${defaultTimeouts.statement_timeout / 1000 + 0.5})`.execute(
      trx,
    );
  });
  assert.deepEqual(await exit, [0, null]);
}

export async function verifyDetailsUpgrade(db: Kysely<Database>, url: string) {
  await migrate(db, '003_catalog');
  const summary: EventSummary = {
    id: 'upgrade-sentinel',
    title: 'Preserved original',
    areaId: 'coacalco',
    image: null,
    venue: null,
    neighborhood: null,
    category: null,
    schedule: { kind: 'unannounced' },
    price: { kind: 'unknown' },
    status: 'postponed',
    updatedAt: '2026-09-01T12:00:00Z',
  };
  await db
    .insertInto('browse_areas')
    .values({
      id: 'coacalco',
      name: 'Coacalco',
      administrative_context: 'Original context',
      kind: 'municipality',
      country: 'MX',
      timezone: 'America/Mexico_City',
      reference_date: '2026-09-01',
      dataset_version: 'original-v1',
    })
    .execute();
  await db
    .insertInto('catalog_events')
    .values({
      id: summary.id,
      area_id: summary.areaId,
      summary,
      order_key: '1',
    })
    .execute();
  await db
    .insertInto('catalog_source_records')
    .values({
      event_id: summary.id,
      source: 'original-source',
      source_record_id: 'original-record',
      is_demo: false,
    })
    .execute();
  await db
    .insertInto('fixture_state')
    .values({ source: 'upgrade-sentinel', executions: 42 })
    .execute();
  const areasBefore = await db.selectFrom('browse_areas').selectAll().execute();
  const eventsBefore = await db
    .selectFrom('catalog_events')
    .selectAll()
    .execute();
  const sourcesBefore = await db
    .selectFrom('catalog_source_records')
    .selectAll()
    .execute();
  await assert.rejects(() => ready(db));
  const app = await createApp(() => ready(db), false, createCatalog(db, true));
  try {
    assert.equal((await app.inject('/v1/ready')).statusCode, 503);
    // Migration 005 meets events with and without details.
    await migrate(db, '004_event_details');
    assert.equal((await app.inject('/v1/ready')).statusCode, 503);
    const described = {
      id: 'upgrade-described',
      area_id: summary.areaId,
      summary: { ...summary, id: 'upgrade-described', venue: 'Café ΟΔΟΣ' },
      details: {
        endsAt: null,
        description: 'Niños: 100%',
        address: 'Not searched',
        externalUrl: null,
      },
      order_key: '1',
    };
    await db.insertInto('catalog_events').values(described).execute();
    await migrateSlowly(db, url);
    await migrate(db);
    assert.equal((await app.inject('/v1/ready')).statusCode, 200);
    assert.deepEqual(
      await db.selectFrom('browse_areas').selectAll().execute(),
      areasBefore,
    );
    assert.deepEqual(
      await db.selectFrom('catalog_events').selectAll().orderBy('id').execute(),
      [
        {
          ...described,
          search_text: ' preserved original cafe οδοσ ninos 100 ',
        },
        ...eventsBefore.map((row) => ({
          ...row,
          details: null,
          search_text: ' preserved original ',
        })),
      ],
    );
    // PostgreSQL keeps the text equal to the event on every later write.
    const renamed = await db
      .updateTable('catalog_events')
      .set({ summary: { ...described.summary, title: 'Año nuevo' } })
      .where('id', '=', described.id)
      .returning('search_text')
      .executeTakeFirstOrThrow();
    assert.equal(renamed.search_text, ' ano nuevo cafe οδοσ ninos 100 ');
    await db
      .deleteFrom('catalog_events')
      .where('id', '=', described.id)
      .execute();
    assert.deepEqual(
      await db.selectFrom('catalog_source_records').selectAll().execute(),
      sourcesBefore,
    );
    assert.equal(
      (
        await db
          .selectFrom('fixture_state')
          .select('executions')
          .where('source', '=', 'upgrade-sentinel')
          .executeTakeFirstOrThrow()
      ).executions,
      42,
    );
    const reply = await app.inject('/v1/events/upgrade-sentinel');
    assert.equal(reply.statusCode, 200);
    const result = parseEventDetailsResponse(reply.json());
    assert.deepEqual(result.event, summary);
    assert.deepEqual(result.details, {
      endsAt: null,
      description: null,
      address: null,
      externalUrl: null,
    });
    await assert.rejects(() =>
      sql`update catalog_events set details = '[]'::jsonb where id = 'upgrade-sentinel'`.execute(
        db,
      ),
    );
  } finally {
    await app.close();
  }
  await db
    .deleteFrom('catalog_source_records')
    .where('event_id', '=', summary.id)
    .execute();
  await db.deleteFrom('catalog_events').where('id', '=', summary.id).execute();
  await db
    .deleteFrom('fixture_state')
    .where('source', '=', 'upgrade-sentinel')
    .execute();
}

export async function verifyEventDetails(db: Kysely<Database>, url: string) {
  await seedDemo(db, url, '2026-09-07');
  const catalog = createCatalog(
    db,
    true,
    () => new Date('2026-12-01T12:00:00Z'),
  );
  const app = await createApp(() => ready(db), false, catalog);
  try {
    const records = await db
      .selectFrom('catalog_events')
      .selectAll()
      .orderBy('id')
      .execute();
    assert.equal(records.length, 198);
    for (const record of records) {
      const reply = await app.inject(
        '/v1/events/' + encodeURIComponent(record.id),
      );
      assert.equal(reply.statusCode, 200, record.id);
      const result = parseEventDetailsResponse(reply.json());
      assert.deepEqual(result.event, record.summary);
      assert.deepEqual(result.details, record.details);
      assert.equal(result.area.id, record.area_id);
      assert.equal(result.demo.datasetVersion, 'demo-v3:2026-09-07');
    }
    const batchPath = (ids: string[]) =>
      '/v1/event-details?' +
      ids.map((id) => 'id=' + encodeURIComponent(id)).join('&');
    // The same details as one by one, in the order asked, across all areas.
    const all = records.map((record) => record.id).reverse();
    for (let start = 0; start < all.length; start += 49) {
      const ids = all.slice(start, start + 49);
      const reply = await app.inject(batchPath([...ids, 'unknown']));
      assert.equal(reply.statusCode, 200);
      const batch = parseEventDetailsBatchResponse(reply.json(), [
        ...ids,
        'unknown',
      ]);
      assert.deepEqual(reply.json(), batch);
      assert.deepEqual(batch.missing, ['unknown']);
      assert.deepEqual(
        batch.items.map((item) => item.event.id),
        ids,
      );
      for (const item of batch.items)
        assert.deepEqual(
          item,
          (
            await app.inject('/v1/events/' + encodeURIComponent(item.event.id))
          ).json(),
        );
    }
    // One statement, so that one snapshot serves the whole batch.
    const statements: string[] = [];
    const counted = createCatalog(
      db.withPlugin({
        transformQuery: ({ node }) => {
          statements.push(node.kind);
          return node;
        },
        transformResult: async ({ result }) => result,
      }),
      true,
    );
    assert.equal(
      (await counted.eventDetailsBatch(all.slice(0, 50))).items.length,
      50,
    );
    assert.deepEqual(statements, ['SelectQueryNode']);
    assert.ok(records.some((r) => r.summary.status === 'cancelled'));
    assert.ok(records.some((r) => r.summary.status === 'postponed'));
    assert.ok(records.some((r) => r.details?.description === null));
    assert.ok(records.some((r) => r.details?.endsAt === null));
    assert.ok(records.some((r) => r.details?.externalUrl === null));
    assert.ok(
      records.some((r) => (r.details?.description?.length ?? 0) > 1000),
    );
    assert.ok(
      records.some(
        (r) =>
          r.summary.schedule.kind === 'exact' &&
          r.details?.endsAt &&
          Date.parse(r.details.endsAt) -
            Date.parse(r.summary.schedule.startsAt) >
            12 * 3600000,
      ),
    );
    for (const id of ['unknown', 'a'.repeat(160)]) {
      const result = await app.inject('/v1/events/' + id);
      assert.equal(result.statusCode, 404);
      assert.equal(result.json().error.code, 'EVENT_NOT_FOUND');
    }
    for (const id of [
      'a'.repeat(161),
      ':bad',
      'space id',
      'bad/id',
      'bad\\id',
      'bad?query',
      "quote'",
      'bad\u0000',
    ]) {
      const result = await app.inject('/v1/events/' + encodeURIComponent(id));
      assert.equal(result.statusCode, 400, id);
      assert.equal(result.json().error.code, 'INVALID_REQUEST');
    }
    const doc = (await app.inject('/v1/openapi.json')).json();
    const route = doc.paths['/v1/events/{eventId}'].get;
    for (const status of ['200', '400', '404', '503'])
      assert.ok(route.responses[status]);
    assert.equal(route.parameters[0].schema.maxLength, 160);
    const legacy = parseEventsResponse(
      (await app.inject('/v1/events?areaId=coacalco')).json(),
    );
    assert.ok(
      legacy.items.every(
        (event) => !('details' in event) && !('endsAt' in event),
      ),
    );
    const sample = records[0]!;
    for (const bad of [
      { ...sample.details, externalUrl: 'https://evil.test/' },
      { ...sample.details, endsAt: '2026-02-30T22:00:00Z' },
      { ...sample.details, unexpected: true },
    ]) {
      await sql`update catalog_events set details = ${JSON.stringify(bad)}::jsonb where id = ${sample.id}`.execute(
        db,
      );
      const result = await app.inject(
        '/v1/events/' + encodeURIComponent(sample.id),
      );
      assert.equal(result.statusCode, 503);
      assert.equal(result.json().error.code, 'CATALOG_UNAVAILABLE');
      assert.doesNotMatch(result.body, /SQL|select|password|evil/);
      // In a batch it is in neither list and does not cost the others.
      const healthy = records[1]!.id;
      const batch = await app.inject(
        batchPath([sample.id, healthy, 'unknown']),
      );
      assert.equal(batch.statusCode, 200);
      assert.deepEqual(
        batch
          .json()
          .items.map((item: { event: { id: string } }) => item.event.id),
        [healthy],
      );
      assert.deepEqual(batch.json().missing, ['unknown']);
      assert.doesNotMatch(batch.body, /evil/);
    }
    await db
      .updateTable('catalog_events')
      .set({ details: sample.details })
      .where('id', '=', sample.id)
      .execute();
    // An event of an area that the app does not offer is not found, as before.
    const area = await db
      .selectFrom('browse_areas')
      .selectAll()
      .where('id', '=', sample.area_id)
      .executeTakeFirstOrThrow();
    await db
      .insertInto('browse_areas')
      .values({ ...area, id: 'elsewhere' })
      .execute();
    await db
      .insertInto('catalog_events')
      .values({
        id: 'elsewhere:1',
        details: sample.details,
        order_key: sample.order_key,
        area_id: 'elsewhere',
        summary: { ...sample.summary, id: 'elsewhere:1', areaId: 'elsewhere' },
      })
      .execute();
    const outside = await app.inject(batchPath(['elsewhere:1', sample.id]));
    assert.deepEqual(outside.json().missing, ['elsewhere:1']);
    assert.equal(outside.json().items.length, 1);
    assert.equal(
      (await app.inject('/v1/events/elsewhere:1')).json().error.code,
      'EVENT_NOT_FOUND',
    );
    await db
      .deleteFrom('catalog_events')
      .where('id', '=', 'elsewhere:1')
      .execute();
    await db.deleteFrom('browse_areas').where('id', '=', 'elsewhere').execute();
    // Existing database identity constraints reject mismatched summary IDs.
    await assert.rejects(() =>
      db
        .updateTable('catalog_events')
        .set({ summary: { ...sample.summary, id: 'different-event' } })
        .where('id', '=', sample.id)
        .execute(),
    );
    await sql`alter table catalog_events rename to catalog_events_unavailable`.execute(
      db,
    );
    try {
      const result = await app.inject(
        '/v1/events/' + encodeURIComponent(sample.id),
      );
      assert.equal(result.statusCode, 503);
      assert.equal(result.json().error.code, 'CATALOG_UNAVAILABLE');
      assert.doesNotMatch(result.body, /SQL|select|password|catalog_events/);
      const batch = await app.inject(batchPath([sample.id]));
      assert.equal(batch.statusCode, 503);
      assert.equal(batch.json().error.code, 'CATALOG_UNAVAILABLE');
      assert.doesNotMatch(batch.body, /SQL|select|password|catalog_events/);
    } finally {
      await sql`alter table catalog_events_unavailable rename to catalog_events`.execute(
        db,
      );
    }
    const disabled = await createApp(
      async () => {},
      false,
      createCatalog(db, false),
    );
    try {
      assert.equal(
        (await disabled.inject('/v1/events/' + encodeURIComponent(sample.id)))
          .statusCode,
        503,
      );
      assert.equal(
        (await disabled.inject(batchPath([sample.id]))).statusCode,
        503,
      );
    } finally {
      await disabled.close();
    }
  } finally {
    await app.close();
  }
}
