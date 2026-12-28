import assert from 'node:assert/strict';
import type { Kysely } from 'kysely';
import { parseAreasResponse } from '@mireqo/contracts';
import type { Database } from '../src/db/database.ts';
import { seedDemo } from '../src/db/demo.ts';
import { createCatalog, orderKey } from '../src/catalog.ts';
import { createApp } from '../src/app.ts';
import { snapshot } from './support.ts';
export async function verifyCatalog(db: Kysely<Database>, url: string) {
  await assert.rejects(() => seedDemo(db, url, '2026-02-30'));
  await assert.rejects(() => seedDemo(db, url, '2026-09-07', 'production'));
  await assert.rejects(() =>
    seedDemo(db, url.replace('54330', '54329'), '2026-09-07'),
  );
  await seedDemo(db, url, '2026-09-07');
  const before = await db
    .selectFrom('catalog_events')
    .selectAll()
    .orderBy('id')
    .execute();
  await seedDemo(db, url, '2026-09-07');
  assert.deepEqual(
    await db.selectFrom('catalog_events').selectAll().orderBy('id').execute(),
    before,
  );
  assert.equal(before.length, 198);
  // Date filters read order_key alone, so it must follow the event's schedule.
  for (const row of before) assert.equal(row.order_key, orderKey(row.summary));
  assert.equal(
    (await db.selectFrom('catalog_source_records').selectAll().execute())
      .length,
    198,
  );
  const app = await createApp(async () => {}, false, createCatalog(db, true));
  try {
    const areas = await app.inject('/v1/areas');
    assert.equal(areas.statusCode, 200);
    assert.equal(parseAreasResponse(areas.json()).items.length, 3);
    const sample = before[0]!;
    await db
      .insertInto('catalog_events')
      .values({
        id: 'unrelated',
        area_id: sample.area_id,
        summary: { ...sample.summary, id: 'unrelated' },
        details: sample.details,
        order_key: sample.order_key,
      })
      .execute();
    const unrelatedBefore = await db
      .selectFrom('catalog_events')
      .selectAll()
      .where('id', '=', 'unrelated')
      .executeTakeFirstOrThrow();
    await seedDemo(db, url, '2026-09-08');
    assert.deepEqual(
      await db
        .selectFrom('catalog_events')
        .selectAll()
        .where('id', '=', 'unrelated')
        .executeTakeFirstOrThrow(),
      unrelatedBefore,
    );
    // Mid-transaction identity collision must roll back earlier areas and rows.
    await db
      .deleteFrom('catalog_source_records')
      .where('event_id', '=', 'demo:tultitlan:01')
      .execute();
    const beforeFailure = await snapshot(db);
    await assert.rejects(() => seedDemo(db, url, '2026-09-09'));
    assert.deepEqual(await snapshot(db), beforeFailure);
  } finally {
    await app.close();
  }
  const disabled = await createApp(
    async () => {},
    false,
    createCatalog(db, false),
  );
  try {
    assert.equal((await disabled.inject('/v1/areas')).statusCode, 503);
  } finally {
    await disabled.close();
  }
}
