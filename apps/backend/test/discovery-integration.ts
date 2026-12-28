import assert from 'node:assert/strict';
import type { Kysely } from 'kysely';
import {
  parseDiscoveryContextResponse,
  parseDiscoveryEventsResponse,
  type DiscoveryDate,
  type DiscoveryEventsQuery,
  type EventSummary,
  type SearchEventsQuery,
} from '@mireqo/contracts';
import type { Database } from '../src/db/database.ts';
import { seedDemo } from '../src/db/demo.ts';
import { createCatalog } from '../src/catalog.ts';
import { createApp } from '../src/app.ts';
import {
  allPages,
  eventIds,
  insertEvent,
  withoutCatalogEvents,
} from './support.ts';
export async function verifyDiscovery(db: Kysely<Database>, url: string) {
  await seedDemo(db, url, '2026-09-18');
  let now = new Date('2026-09-18T20:00:00.000Z'); // Friday,14:00 Mexico City
  const catalog = createCatalog(db, true, () => now);
  const app = await createApp(async () => {}, false, catalog);
  try {
    const context = parseDiscoveryContextResponse(
      (await app.inject('/v1/discovery/context?areaId=coacalco')).json(),
    );
    assert.equal(context.context.localDate, '2026-09-18');
    assert.equal(context.context.asOf, now.toISOString());
    const base = {
      areaId: 'coacalco',
      context: context.context.token,
      date: 'default' as const,
    };
    const sample = (
      await db
        .selectFrom('catalog_events')
        .select('summary')
        .where('id', '=', 'demo:coacalco:01')
        .executeTakeFirstOrThrow()
    ).summary;
    const fixtures: EventSummary[] = [
      {
        ...sample,
        id: 'boundary:past',
        schedule: {
          kind: 'exact',
          startsAt: '2026-09-18T19:59:59.999Z',
          timezone: 'America/Mexico_City',
        },
        category: null,
        price: { kind: 'unknown' },
      },
      {
        ...sample,
        id: 'boundary:now',
        schedule: {
          kind: 'exact',
          startsAt: now.toISOString(),
          timezone: 'America/Mexico_City',
        },
        category: 'Music',
        price: { kind: 'fixed', amountMinor: 0, currency: 'MXN' },
      },
      {
        ...sample,
        id: 'boundary:utc-next-day',
        schedule: {
          kind: 'exact',
          startsAt: '2026-09-19T05:59:59.999Z',
          timezone: 'America/Mexico_City',
        },
      },
      {
        ...sample,
        id: 'boundary:tomorrow',
        schedule: {
          kind: 'exact',
          startsAt: '2026-09-19T06:00:00.000Z',
          timezone: 'America/Mexico_City',
        },
      },
      {
        ...sample,
        id: 'boundary:undated',
        schedule: { kind: 'unannounced' },
        category: 'Music',
      },
      {
        ...sample,
        id: 'boundary:yesterday',
        schedule: {
          kind: 'date-only',
          date: '2026-09-17',
          timezone: 'America/Mexico_City',
        },
      },
    ];
    for (const summary of fixtures) await insertEvent(db, summary);
    const allRows = await db
      .selectFrom('catalog_events')
      .selectAll()
      .where('area_id', '=', 'coacalco')
      .orderBy('order_key')
      .orderBy('id')
      .execute();
    async function all(query: DiscoveryEventsQuery) {
      const ids = eventIds(
        await allPages((next) =>
          catalog.discoveryEvents({ ...query, limit: 2, ...next }),
        ),
      );
      assert.equal(new Set(ids).size, ids.length);
      return ids;
    }
    const upcoming = await all(base);
    assert.ok(!upcoming.includes('boundary:past'));
    assert.ok(!upcoming.includes('boundary:yesterday'));
    assert.ok(upcoming.includes('boundary:now'));
    assert.ok(upcoming.includes('demo:coacalco:01'));
    assert.equal(upcoming.at(-1), 'demo:coacalco:10');
    const today = await all({ ...base, date: 'today' });
    assert.ok(today.includes('boundary:past'));
    assert.ok(today.includes('boundary:utc-next-day'));
    assert.ok(!today.includes('boundary:tomorrow'));
    assert.ok(!today.includes('boundary:undated'));
    const tomorrow = await all({ ...base, date: 'tomorrow' });
    assert.ok(tomorrow.includes('boundary:tomorrow'));
    assert.ok(!tomorrow.includes('boundary:utc-next-day'));
    for (const date of [
      'default',
      'today',
      'tomorrow',
      'week',
      'weekend',
    ] as DiscoveryDate[]) {
      const allowed = new Set(await all({ ...base, date }));
      for (const category of ['music', 'market', 'art', 'outdoors'] as const) {
        const ids = await all({ ...base, date, category });
        assert.deepEqual(
          ids,
          allRows
            .filter(
              (r) =>
                allowed.has(r.id) &&
                r.summary.category ===
                  {
                    music: 'Music',
                    market: 'Market',
                    art: 'Art',
                    outdoors: 'Outdoors',
                  }[category],
            )
            .map((r) => r.id),
        );
      }
      const free = await all({ ...base, date, collection: 'free' });
      assert.deepEqual(
        free,
        allRows
          .filter((r) => allowed.has(r.id) && r.summary.price.kind === 'free')
          .map((r) => r.id),
      );
    }
    // Event lists read search without a query. With nothing chosen in a list,
    // that must return exactly what the Discover scope it came from returns.
    const areaIds = (
      await db
        .selectFrom('catalog_events')
        .select('area_id')
        .distinct()
        .execute()
    ).map((r) => r.area_id);
    assert.ok(areaIds.length > 1);
    async function searched(query: SearchEventsQuery) {
      return eventIds(
        await allPages((next) =>
          catalog.searchEvents({ ...query, limit: 30, ...next }),
        ),
      );
    }
    for (const areaId of areaIds) {
      const scope = {
        areaId,
        context: (await catalog.discoveryContext(areaId)).context.token,
      };
      for (const date of [
        'default',
        'today',
        'tomorrow',
        'weekend',
        'week',
      ] as const) {
        const chosen = date === 'default' ? 'any' : date;
        const pairs: [
          Partial<DiscoveryEventsQuery>,
          Partial<SearchEventsQuery>,
        ][] = [
          [{}, {}],
          ...(['music', 'market', 'art', 'outdoors'] as const).map(
            (
              category,
            ): [Partial<DiscoveryEventsQuery>, Partial<SearchEventsQuery>] => [
              { category },
              { category: [category] },
            ],
          ),
          [{ collection: 'free' }, { price: 'free' }],
          [{ collection: 'music' }, { category: ['music'] }],
          // Temporal collections exist only under the default date.
          ...(date === 'default'
            ? ([
                [{ collection: 'today' }, { date: 'today' }],
                [{ collection: 'weekend' }, { date: 'weekend' }],
              ] satisfies [
                Partial<DiscoveryEventsQuery>,
                Partial<SearchEventsQuery>,
              ][])
            : []),
        ];
        for (const [discovery, search] of pairs)
          assert.deepEqual(
            await searched({ ...scope, date: chosen, ...search }),
            await all({ ...scope, date, ...discovery }),
            JSON.stringify([areaId, date, discovery]),
          );
      }
    }
    const first = await catalog.discoveryEvents({ ...base, limit: 2 });
    assert.ok(first.nextCursor);
    // Clock moves across midnight; already-issued generation and paging stay consistent.
    now = new Date('2026-09-19T07:00:00.000Z');
    assert.deepEqual(await all(base), upcoming);
    const newer = await catalog.discoveryContext('coacalco');
    assert.equal(newer.context.localDate, '2026-09-19');
    const badQueries: Record<string, string>[] = [
      { date: 'weekend' },
      { category: 'music' },
      { collection: 'free' },
      { areaId: 'tultitlan' },
      { context: newer.context.token },
      { cursor: first.nextCursor!.slice(0, -3) + 'abc' },
    ];
    async function assertRefused(changes: Record<string, string>) {
      const params = new URLSearchParams({ ...base, ...changes });
      const reply = await app.inject('/v1/discovery/events?' + params);
      assert.equal(reply.statusCode, 400, JSON.stringify(changes));
    }
    for (const changes of badQueries)
      await assertRefused({ cursor: first.nextCursor!, ...changes });
    await assertRefused({ date: 'no' });
    await assertRefused({ collection: 'today', date: 'today' });
    await assertRefused({ extra: 'x' });
    assert.equal(
      (await app.inject('/v1/discovery/context?areaId=missing')).statusCode,
      404,
    );
    assert.equal(
      (await app.inject('/v1/discovery/context?areaId=coacalco&extra=1'))
        .statusCode,
      400,
    );
    const response = await app.inject(
      '/v1/discovery/events?' + new URLSearchParams(base),
    );
    assert.equal(response.statusCode, 200);
    parseDiscoveryEventsResponse(response.json());
    await withoutCatalogEvents(db, async () => {
      const reply = await app.inject(
        '/v1/discovery/events?' +
          new URLSearchParams({ ...base, cursor: first.nextCursor! }),
      );
      assert.equal(reply.statusCode, 503);
    });
    await seedDemo(db, url, '2026-09-19');
    for (const cursor of [undefined, first.nextCursor!])
      await assert.rejects(() => catalog.discoveryEvents({ ...base, cursor }), {
        statusCode: 400,
      });
    const current = await catalog.discoveryContext('coacalco');
    now = new Date('2026-09-20T07:00:00.000Z');
    await assert.rejects(
      () =>
        catalog.discoveryEvents({ ...base, context: current.context.token }),
      { statusCode: 400 },
    );
    now = new Date('2026-12-01T12:00:00.000Z');
    const december = await catalog.discoveryContext('coacalco');
    assert.deepEqual(
      (
        await catalog.discoveryEvents({
          ...base,
          context: december.context.token,
          date: 'today',
        })
      ).items,
      [],
    );
    await assert.rejects(
      () => createCatalog(db, false).discoveryContext('coacalco'),
      { statusCode: 503 },
    );
  } finally {
    await app.close();
    await db
      .deleteFrom('catalog_events')
      .where('id', 'like', 'boundary:%')
      .execute();
  }
}
