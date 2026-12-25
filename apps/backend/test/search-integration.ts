import assert from 'node:assert/strict';
import { sql, type Kysely } from 'kysely';
import {
  normalizeSearchText,
  parseSearchEventsResponse,
  searchCriteria,
  type EventSummary,
  type SearchEventsQuery,
} from '@mireqo/contracts';
import type { Database } from '../src/db/database.ts';
import { seedDemo } from '../src/db/demo.ts';
import { createCatalog, orderKey } from '../src/catalog.ts';
import { createApp } from '../src/app.ts';

const timezone = 'America/Mexico_City';
type Query = Omit<SearchEventsQuery, 'areaId' | 'context'>;

function exact(startsAt: string): EventSummary['schedule'] {
  return { kind: 'exact', startsAt, timezone };
}
function dateOnly(date: string): EventSummary['schedule'] {
  return { kind: 'date-only', date, timezone };
}
// Special events live only in the disposable test database and are removed after.
function fixture(
  id: string,
  title: string,
  changes: Partial<EventSummary> = {},
): EventSummary {
  return {
    id: `search:${id}`,
    title,
    areaId: 'coacalco',
    image: null,
    venue: null,
    neighborhood: null,
    category: null,
    schedule: dateOnly('2026-10-10'),
    price: { kind: 'unknown' },
    status: 'scheduled',
    updatedAt: '2026-09-18T12:00:00Z',
    ...changes,
  };
}
const textFixtures = [
  fixture('accent', 'Zqx Música para Niños en Tultitlán'),
  fixture('art', 'Zqx Art for artists'),
  fixture('party', 'Zqx Garden party'),
  fixture(
    'punctuation',
    "Zqx rock'n'roll (a|b) 100% under_score back\\slash [y]* 2x",
  ),
  fixture('fields', 'Zqx fields', {
    venue: 'Foro Alfa',
    neighborhood: 'Barrio Beta',
    category: 'Music',
  }),
  fixture('scripts', 'Zqx ΟΔΟΣ Жар 東京 한글 İstanbul が'),
  fixture('decomposed', 'Zqx Cafe\u0301 pin\u0303ata'),
];
// Local wall-clock times in Mexico City (UTC-6) on Tuesday 22 September.
const timeFixtures = (
  [
    ['0000', '2026-09-22T06:00:00Z'],
    ['0459', '2026-09-22T10:59:59.999Z'],
    ['0500', '2026-09-22T11:00:00Z'],
    ['1159', '2026-09-22T17:59:59.999Z'],
    ['1200', '2026-09-22T18:00:00Z'],
    ['1759', '2026-09-22T23:59:59.999Z'],
    ['1800', '2026-09-23T00:00:00Z'],
    ['2159', '2026-09-23T03:59:59.999Z'],
    ['2200', '2026-09-23T04:00:00Z'],
  ] as const
).map(([local, startsAt]) =>
  fixture(`time:${local}`, `Zqt ${local}`, { schedule: exact(startsAt) }),
);
const dateFixtures = [
  fixture('past', 'Zqd past', { schedule: exact('2026-09-18T19:59:59.999Z') }),
  fixture('yesterday', 'Zqd yesterday', { schedule: dateOnly('2026-09-17') }),
  fixture('undated', 'Zqd undated', {
    schedule: { kind: 'unannounced' },
    price: { kind: 'free' },
    category: 'Music',
  }),
  fixture('sunday', 'Zqd sunday', {
    schedule: exact('2026-09-21T05:59:59.999Z'),
  }),
  fixture('monday', 'Zqd monday', { schedule: exact('2026-09-21T06:00:00Z') }),
  fixture('next-sunday', 'Zqd next sunday', {
    schedule: exact('2026-09-28T05:59:59.999Z'),
    price: { kind: 'fixed', amountMinor: 0, currency: 'MXN' },
  }),
  fixture('after', 'Zqd after', { schedule: exact('2026-09-28T06:00:00Z') }),
  fixture('far', 'Zqd far', {
    schedule: dateOnly('2027-09-18'),
    price: { kind: 'free' },
  }),
];
const fixtures = [...textFixtures, ...timeFixtures, ...dateFixtures];

const fixtureId = (name: string) => `search:${name}`;
const local = new Intl.DateTimeFormat('en-CA', {
  timeZone: timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});
function localStart(startsAt: string) {
  const parts = local.formatToParts(new Date(startsAt));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
  };
}
// Independent restatement of the filter rules, with literal calendar dates for a
// browsing context issued on Friday 18 September 2026 at 14:00.
function matches(event: EventSummary, query: Query, asOf: string): boolean {
  const { schedule, price, category } = event;
  const day =
    schedule.kind === 'exact'
      ? localStart(schedule.startsAt).date
      : schedule.kind === 'date-only'
        ? schedule.date
        : null;
  const ranges = {
    today: ['2026-09-18', '2026-09-18'],
    tomorrow: ['2026-09-19', '2026-09-19'],
    weekend: ['2026-09-19', '2026-09-20'],
    week: ['2026-09-18', '2026-09-20'],
    'next-week': ['2026-09-21', '2026-09-27'],
    custom: [query.from!, query.to!],
  };
  const date = query.date ?? 'any';
  if (date === 'any') {
    // String order is unreliable across precisions, so compare instants.
    if (
      schedule.kind === 'exact' &&
      Date.parse(schedule.startsAt) < Date.parse(asOf)
    )
      return false;
    if (schedule.kind === 'date-only' && day! < '2026-09-18') return false;
  } else if (!day || day < ranges[date][0]! || day > ranges[date][1]!)
    return false;
  if (query.category?.length) {
    const ids = query.category as string[];
    if (!category || !ids.includes(category.toLowerCase())) return false;
  }
  if (query.price === 'free' && price.kind !== 'free') return false;
  if (query.price === 'paid' && ['free', 'unknown'].includes(price.kind))
    return false;
  if (query.time && query.time !== 'any') {
    if (schedule.kind !== 'exact') return false;
    const { hour } = localStart(schedule.startsAt);
    const window =
      hour < 5 || hour >= 22
        ? 'night'
        : hour < 12
          ? 'morning'
          : hour < 18
            ? 'afternoon'
            : 'evening';
    if (window !== query.time) return false;
  }
  return true;
}

export async function verifySearch(db: Kysely<Database>, url: string) {
  await seedDemo(db, url, '2026-09-18');
  const issued = new Date('2026-09-18T20:00:00.000Z');
  let now = issued;
  const catalog = createCatalog(db, true, () => now);
  const app = await createApp(async () => {}, false, catalog);
  try {
    for (const summary of fixtures)
      await db
        .insertInto('catalog_events')
        .values({
          id: summary.id,
          area_id: summary.areaId,
          summary,
          order_key: orderKey(summary),
        })
        .execute();
    await db
      .updateTable('catalog_events')
      .set({
        details: {
          endsAt: null,
          description: 'Gamma delta; épsilon.\nLínea_dos',
          address: 'Zeta street',
          externalUrl: null,
        },
      })
      .where('id', '=', fixtureId('fields'))
      .execute();
    const rows = await db
      .selectFrom('catalog_events')
      .selectAll()
      .where('area_id', '=', 'coacalco')
      .orderBy('order_key')
      .orderBy('id')
      .execute();
    const { context } = await catalog.discoveryContext('coacalco');
    const base = { areaId: 'coacalco', context: context.token };

    // Walks every page, checking the total, echo and uniqueness along the way.
    async function all(query: Query, limit = 30) {
      let cursor: string | null = null;
      const ids: string[] = [];
      const totals = new Set<number>();
      do {
        const page = await catalog.searchEvents({
          ...base,
          ...query,
          limit,
          ...(cursor ? { cursor } : {}),
        });
        assert.deepEqual(page.query, searchCriteria(query));
        totals.add(page.total);
        ids.push(...page.items.map((e) => e.id));
        cursor = page.nextCursor;
      } while (cursor);
      assert.equal(new Set(ids).size, ids.length);
      assert.deepEqual([...totals], [ids.length], JSON.stringify(query));
      return ids;
    }
    async function found(q: string) {
      return (await all({ q })).sort();
    }
    const ids = (...names: string[]) => names.map(fixtureId).sort();
    const everyText = textFixtures.map((e) => e.id).sort();

    // Every fixture that default date eligibility keeps.
    const upcomingIds = fixtures
      .map((e) => e.id)
      .filter((id) => !ids('past', 'yesterday').includes(id))
      .sort();
    // Matching: accents, case, several words, word starts and punctuation.
    for (const [q, expected] of [
      ['ZQX', everyText],
      ['zqx musica ninos', ids('accent')],
      ['NIÑOS música zqx', ids('accent')],
      ['zqx mus tultit', ids('accent')],
      ['zqx art', ids('art')],
      ['zqx arti', ids('art')],
      ['zqx party', ids('party')],
      ['zqx rtists', []],
      ['zqx musica party', []],
      ['zqx roll rock', ids('punctuation')],
      ['zqx rocknroll', []],
      ['zqx 100%', ids('punctuation')],
      ['zqx under_score', ids('punctuation')],
      ['zqx score', ids('punctuation')],
      ['zqx back\\slash', ids('punctuation')],
      ['zqx (a|b)', ids('fields', 'punctuation')],
      // Pattern characters only separate words; they never match anything.
      ['zqx %', everyText],
      ['zqx _', everyText],
      ['zqx .*', everyText],
      ['zqx \\', everyText],
      ['zqx \' " ;--', everyText],
      ['%qx%', []],
      ['zq%', upcomingIds],
      ['z_x', []],
      ['.qx', []],
      ['zqx|party', ids('party')],
      ['^zqx$ [y]+', ids('punctuation')],
      ['zqx 2x', ids('punctuation')],
      ['zqx x', []],
      // Venue, neighborhood, category and description; never the address.
      ['zqx foro alfa', ids('fields')],
      ['zqx beta', ids('fields')],
      ['zqx music', ids('accent', 'fields')],
      ['zqx gamma epsilon', ids('fields')],
      ['zqx linea dos', ids('fields')],
      ['zqx zeta', []],
      // Letters outside ASCII.
      ['zqx οδοσ', ids('scripts')],
      ['zqx οδος', ids('scripts')],
      ['zqx жар', ids('scripts')],
      ['zqx 東京', ids('scripts')],
      ['zqx 한글', ids('scripts')],
      ['zqx istanbul', ids('scripts')],
      ['zqx か', ids('scripts')],
      ['zqx café', ids('decomposed')],
      ['zqx pinata', ids('decomposed')],
    ] as [string, string[]][])
      assert.deepEqual(await found(q), expected, q);
    // SQL splits stored text into the same words the shared rule produces.
    for (const event of textFixtures)
      assert.ok(
        (await found(normalizeSearchText(event.title))).includes(event.id),
        event.title,
      );

    // Time boundaries.
    for (const [time, names] of [
      ['morning', ['0500', '1159']],
      ['afternoon', ['1200', '1759']],
      ['evening', ['1800', '2159']],
      ['night', ['0000', '0459', '2200']],
    ] as const)
      assert.deepEqual(
        (await all({ q: 'zqt', time })).sort(),
        ids(...names.map((name) => `time:${name}`)),
        time,
      );
    // Date boundaries, unannounced and date-only events.
    assert.deepEqual(await all({ q: 'zqd' }, 2), [
      ...['sunday', 'monday', 'next-sunday', 'after', 'far', 'undated'].map(
        fixtureId,
      ),
    ]);
    assert.deepEqual(await all({ q: 'zqd', date: 'week' }), [
      fixtureId('past'),
      fixtureId('sunday'),
    ]);
    assert.deepEqual(await all({ q: 'zqd', date: 'next-week' }), [
      fixtureId('monday'),
      fixtureId('next-sunday'),
    ]);
    assert.deepEqual(
      await all({
        q: 'zqd',
        date: 'custom',
        from: '2026-09-17',
        to: '2026-09-18',
      }),
      [fixtureId('yesterday'), fixtureId('past')],
    );
    assert.deepEqual(
      await all({
        q: 'zqd',
        date: 'custom',
        from: '2027-09-18',
        to: '2027-09-18',
      }),
      [fixtureId('far')],
    );
    assert.deepEqual(await all({ q: 'zqd', price: 'free' }), [
      fixtureId('far'),
      fixtureId('undated'),
    ]);
    assert.deepEqual(await all({ q: 'zqd', price: 'paid' }), [
      fixtureId('next-sunday'),
    ]);

    // Every filter alone and combined, against the whole area.
    const dates: Query[] = [
      {},
      { date: 'today' },
      { date: 'tomorrow' },
      { date: 'weekend' },
      { date: 'week' },
      { date: 'next-week' },
      { date: 'custom', from: '2026-09-19', to: '2026-09-22' },
    ];
    const categories: Query[] = [
      {},
      { category: ['art'] },
      { category: ['outdoors', 'music'] },
      { category: ['music', 'market', 'art', 'outdoors'] },
    ];
    let nonEmpty = 0;
    for (const date of dates)
      for (const category of categories)
        for (const price of ['any', 'free', 'paid'] as const)
          for (const time of [
            'any',
            'morning',
            'afternoon',
            'evening',
            'night',
          ] as const) {
            const query = { ...date, ...category, price, time };
            const expected = rows
              .filter((r) => matches(r.summary, query, context.asOf))
              .map((r) => r.id);
            if (expected.length) nonEmpty++;
            assert.deepEqual(await all(query), expected, JSON.stringify(query));
          }
    assert.ok(nonEmpty > 100);
    const combined: Query = {
      q: 'demo',
      date: 'week',
      category: ['music', 'art'],
      price: 'paid',
      time: 'afternoon',
    };
    const expected = rows
      .filter(
        (r) =>
          matches(r.summary, combined, context.asOf) &&
          r.id.startsWith('demo:'),
      )
      .map((r) => r.id);
    assert.ok(expected.length > 1);
    assert.deepEqual(await all(combined, 1), expected);
    assert.deepEqual(await all({ q: 'zzzz' }), []);
    // A renewed list asks for a large first page and continues in small ones.
    const head = await catalog.searchEvents({ ...base, limit: 30 });
    const tail = await catalog.searchEvents({
      ...base,
      limit: 6,
      cursor: head.nextCursor!,
    });
    assert.deepEqual(
      [...head.items, ...tail.items].map((e) => e.id),
      (await all({}, 6)).slice(0, 36),
    );
    // Search shares discovery's eligibility and calendar ranges.
    for (const [date, discovery] of [
      ['any', 'default'],
      ['today', 'today'],
      ['weekend', 'weekend'],
    ] as const) {
      const shared = await catalog.discoveryEvents({
        ...base,
        date: discovery,
        limit: 30,
      });
      const search = await catalog.searchEvents({ ...base, date, limit: 30 });
      assert.deepEqual(search.items, shared.items);
    }

    // The HTTP surface.
    const request = (params: [string, string][]) =>
      app.inject('/v1/search/events?' + new URLSearchParams(params));
    const required: [string, string][] = [
      ['areaId', 'coacalco'],
      ['context', context.token],
    ];
    const single = await request([...required, ['category', 'art']]);
    assert.equal(single.statusCode, 200, single.body);
    assert.deepEqual(parseSearchEventsResponse(single.json()).query.category, [
      'art',
    ]);
    const several = await request([
      ...required,
      ['q', ' DÉMO '],
      ['category', 'outdoors'],
      ['category', 'music'],
      ['date', 'custom'],
      ['from', '2026-09-18'],
      ['to', '2027-09-18'],
      ['price', 'paid'],
      ['time', 'afternoon'],
      ['limit', '2'],
    ]);
    assert.equal(several.statusCode, 200, several.body);
    const parsed = parseSearchEventsResponse(several.json());
    assert.deepEqual(parsed.query, {
      q: 'demo',
      date: 'custom',
      from: '2026-09-18',
      to: '2027-09-18',
      category: ['music', 'outdoors'],
      price: 'paid',
      time: 'afternoon',
    });
    assert.equal(parsed.items.length, 2);
    assert.ok(parsed.total > 2);
    for (const [name, value] of [
      ['q', ''],
      ['q', 'a'],
      ['q', '%_'],
      ['q', 'x'.repeat(81)],
      ['date', 'default'],
      ['date', ''],
      ['date', 'custom'],
      ['from', '2026-09-18'],
      ['to', '2026-09-18'],
      ['category', 'sport'],
      ['category', ''],
      ['price', 'cheap'],
      ['time', 'noon'],
      ['limit', '0'],
      ['limit', '31'],
      ['cursor', ''],
      ['cursor', 'garbage'],
      ['cursor', context.token],
      ['collection', 'free'],
    ] as [string, string][]) {
      const reply = await request([...required, [name, value]]);
      assert.equal(reply.statusCode, 400, `${name}=${value}`);
      assert.equal(reply.json().error.code, 'INVALID_REQUEST');
    }
    const custom: [string, string][] = [...required, ['date', 'custom']];
    for (const [from, to] of [
      ['2026-09-19', '2026-09-18'],
      ['2026-02-30', '2026-03-01'],
      ['2026-09-18', '2027-09-19'],
      ['2026-9-18', '2026-09-19'],
    ])
      assert.equal(
        (await request([...custom, ['from', from!], ['to', to!]])).statusCode,
        400,
        `${from}..${to}`,
      );
    for (const repeated of [
      ['category', 'art', 'art'],
      ['q', 'demo', 'demo'],
      ['date', 'today', 'week'],
      ['price', 'free', 'paid'],
    ] as const)
      assert.equal(
        (
          await request([
            ...required,
            [repeated[0], repeated[1]],
            [repeated[0], repeated[2]],
          ])
        ).statusCode,
        400,
        repeated.join(),
      );
    assert.equal((await request([required[0]!])).statusCode, 400);
    assert.equal((await request([required[1]!])).statusCode, 400);
    assert.equal(
      (await request([['areaId', 'missing'], required[1]!])).statusCode,
      404,
    );
    // PostgreSQL text cannot hold NUL, so it must be rejected before the query.
    for (const areaId of ['\0', 'coacalco\0'])
      assert.equal(
        (await request([['areaId', areaId], required[1]!])).statusCode,
        400,
      );

    // Cursors bind the context and the complete normalized query.
    const paged: Query = {
      q: 'demo',
      date: 'custom',
      from: '2026-09-18',
      to: '2026-09-30',
      category: ['music', 'art'],
      price: 'paid',
      time: 'afternoon',
    };
    const first = await catalog.searchEvents({ ...base, ...paged, limit: 2 });
    const cursor = first.nextCursor!;
    assert.ok(cursor);
    const second = await catalog.searchEvents({
      ...base,
      ...paged,
      q: ' DEMO! ',
      category: ['art', 'music'],
      limit: 2,
      cursor,
    });
    assert.equal(second.total, first.total);
    now = new Date(issued.getTime() + 1);
    const later = await catalog.discoveryContext('coacalco');
    now = issued;
    const tultitlan = await catalog.discoveryContext('tultitlan');
    for (const changes of [
      { q: 'dem' },
      { q: undefined },
      { from: '2026-09-19' },
      { to: '2026-09-29' },
      { date: 'any' as const, from: undefined, to: undefined },
      { category: ['music' as const] },
      { category: undefined },
      { price: 'any' as const },
      { time: 'any' as const },
      { areaId: 'tultitlan' },
      { areaId: 'tultitlan', context: tultitlan.context.token },
      { context: later.context.token },
      { context: context.token.slice(0, -3) + 'abc' },
      { cursor: cursor.slice(0, -3) + 'abc' },
    ])
      await assert.rejects(
        () => catalog.searchEvents({ ...base, ...paged, cursor, ...changes }),
        { statusCode: 400 },
        JSON.stringify(changes),
      );
    // Discovery and search cursors are not interchangeable.
    const listing = await catalog.discoveryEvents({
      ...base,
      date: 'default',
      limit: 2,
    });
    await assert.rejects(
      () => catalog.searchEvents({ ...base, cursor: listing.nextCursor! }),
      { statusCode: 400 },
    );
    await assert.rejects(
      () =>
        catalog.discoveryEvents({ ...base, date: 'default', cursor: cursor }),
      { statusCode: 400 },
    );
    // A boundary row must still belong to the filtered result.
    const boundary = first.items.at(-1)!;
    const change = (summary: EventSummary) =>
      db
        .updateTable('catalog_events')
        .set({ summary })
        .where('id', '=', boundary.id)
        .execute();
    await change({ ...boundary, price: { kind: 'unknown' } });
    await assert.rejects(
      () => catalog.searchEvents({ ...base, ...paged, cursor }),
      { statusCode: 400 },
    );
    await change(boundary);

    const spec = (await app.inject('/v1/openapi.json')).json();
    const documented = spec.paths['/v1/search/events'].get;
    for (const status of ['200', '400', '404', '503'])
      assert.ok(documented.responses[status], status);
    assert.deepEqual(
      documented.parameters.map((p: { name: string }) => p.name).sort(),
      [
        'areaId',
        'category',
        'context',
        'cursor',
        'date',
        'from',
        'limit',
        'price',
        'q',
        'time',
        'to',
      ],
    );

    await sql`alter table catalog_events rename to catalog_events_unavailable`.execute(
      db,
    );
    try {
      const reply = await request(required);
      assert.equal(reply.statusCode, 503);
      assert.equal(reply.json().error.code, 'CATALOG_UNAVAILABLE');
    } finally {
      await sql`alter table catalog_events_unavailable rename to catalog_events`.execute(
        db,
      );
    }
    await assert.rejects(() => createCatalog(db, false).searchEvents(base), {
      statusCode: 503,
    });
    await assert.rejects(
      () => createCatalog(db, true, () => now).searchEvents(base),
      { statusCode: 400 },
    );
    now = new Date(context.expiresAt);
    await assert.rejects(() => catalog.searchEvents(base), {
      statusCode: 400,
    });
    now = issued;
    await seedDemo(db, url, '2026-09-19');
    await assert.rejects(() => catalog.searchEvents(base), {
      statusCode: 400,
    });
  } finally {
    await app.close();
    await db
      .deleteFrom('catalog_events')
      .where('id', 'like', 'search:%')
      .execute();
  }
}
