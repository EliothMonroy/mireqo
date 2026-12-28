import assert from 'node:assert/strict';
import { Kysely, PostgresDialect, sql } from 'kysely';
import pg from 'pg';
import {
  isValidSearchText,
  normalizeSearchText,
  type DiscoveryContext,
  type EventSummary,
  type SearchDate,
} from '@mireqo/contracts';
import type { Database } from '../src/db/database.ts';
import { seedDemo } from '../src/db/demo.ts';
import { searchDateRange } from '../src/discovery-date.ts';
import { createCatalog } from '../src/catalog.ts';
import {
  allPages,
  eventFixture,
  eventIds,
  insertEvent,
  timezone,
} from './support.ts';

const areaId = 'coacalco';
const hour = 3600000;

// The rules computed from the stored JSON of every row, independent of the stored
// text and of order_key. The words come from the shared rule in JavaScript, so
// that a difference from the SQL that fills the stored text is found. Catalog queries must select the same events.
const dateOfEvent = sql<string>`case summary->'schedule'->>'kind' when 'date-only' then summary->'schedule'->>'date' when 'exact' then to_char((summary->'schedule'->>'startsAt')::timestamptz at time zone ${timezone}, 'YYYY-MM-DD') end`;
async function reference(
  db: Kysely<Database>,
  { asOf, localDate }: DiscoveryContext,
  q: string | undefined,
  range: { start: string; end: string } | null,
) {
  let events = db
    .selectFrom('catalog_events')
    .select(['id', 'summary', 'details'])
    .where('area_id', '=', areaId);
  if (range)
    events = events
      .where(dateOfEvent, '>=', range.start)
      .where(dateOfEvent, '<=', range.end);
  else
    events = events.where(
      sql<boolean>`case summary->'schedule'->>'kind' when 'unannounced' then true when 'date-only' then summary->'schedule'->>'date' >= ${localDate} else (summary->'schedule'->>'startsAt')::timestamptz >= ${asOf}::timestamptz end`,
    );
  const rows = await events.orderBy('order_key').orderBy('id').execute();
  const wanted =
    q === undefined
      ? []
      : normalizeSearchText(q)
          .split(' ')
          .map((word) => ` ${word}`);
  return rows
    .filter(({ summary, details }) => {
      const { title, venue, neighborhood, category } = summary;
      const texts = [
        title,
        venue,
        neighborhood,
        category,
        details?.description,
      ];
      const words = ` ${normalizeSearchText(texts.join(' '))}`;
      return wanted.every((word) => words.includes(word));
    })
    .map((row) => row.id);
}

function random(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
const vocabulary = [
  'música Niños Música NIÑOS concierto',
  'Cafe\u0301 pin\u0303ata u\u0308ber',
  'ΣΊΣΥΦΟΣ Οδός σοφός',
  'İstanbul IŞIK ıslak Straße GROẞE ﬁesta',
  "rock'n'roll 100% under_score back\\slash 'quote' a:b* & | !x",
  'ガールズ カ\u3099ス 東京 한국어 हिन्दी عَرَبِيّ',
  '²³ ½ Ⅷ ٣٤ 42nd 7 2026',
  '🎉🎶 —…',
  'art artists party garden',
  '\ufb2c\ufb2c \u{1d400}\u{10400}',
];
const separators = [' ', ' - ', '% ', "' ", ' _', ':*', '\\', '&'];

// Generated events and requests, compared with the reference rules.
export async function verifyCatalogEquality(db: Kysely<Database>, url: string) {
  await seedDemo(db, url, '2026-09-18');
  const next = random(5);
  const pick = <Value>(values: readonly Value[]) =>
    values[Math.floor(next() * values.length)]!;
  const text = () => `${pick(vocabulary)} ${pick(vocabulary)}`;
  const midnight = Date.parse('2026-09-18T06:00:00Z'); // In Mexico City.
  const titles: string[] = [];
  try {
    for (let index = 0; index < 150; index++) {
      const day = midnight + Math.floor(next() * 24 - 8) * 24 * hour;
      const kind = next();
      const schedule: EventSummary['schedule'] =
        kind < 0.08
          ? { kind: 'unannounced' }
          : kind < 0.3
            ? {
                kind: 'date-only',
                date: new Date(day).toISOString().slice(0, 10),
                timezone,
              }
            : {
                kind: 'exact',
                startsAt: new Date(
                  day + pick([-1, 0, 1, 14 * hour, 14 * hour - 1]),
                ).toISOString(),
                timezone,
              };
      const summary = eventFixture(`generated:${index}`, text(), {
        venue: next() < 0.5 ? pick(vocabulary) : null,
        neighborhood: next() < 0.5 ? pick(vocabulary) : null,
        category: pick(['Music', 'Art', null]),
        schedule,
      });
      titles.push(summary.title);
      await insertEvent(
        db,
        summary,
        next() < 0.5
          ? {
              endsAt: null,
              description: next() < 0.2 ? null : text(),
              address: 'Never searched',
              externalUrl: null,
            }
          : null,
      );
    }
    const dates: SearchDate[] = [
      'any',
      'any',
      'today',
      'tomorrow',
      'weekend',
      'week',
      'next-week',
      'custom',
    ];
    let nonEmpty = 0;
    for (const [clock, localDate] of [
      [midnight - 1, '2026-09-17'],
      [midnight, '2026-09-18'],
      [midnight + 14 * hour, '2026-09-18'],
      [midnight + 24 * hour - 1, '2026-09-18'],
    ] as const) {
      const catalog = createCatalog(db, true, () => new Date(clock));
      const { context } = await catalog.discoveryContext(areaId);
      // In the area's time zone: the first and last clock are a day later in UTC.
      assert.equal(context.localDate, localDate);
      for (let request = 0; request < 60; request++) {
        const parts = Array.from({ length: next() < 0.6 ? 1 : 2 }, () => {
          const word = Array.from(pick(pick(titles).split(' ')));
          return word.slice(0, 1 + Math.floor(next() * word.length)).join('');
        });
        const q = parts.join(pick(separators));
        const date = pick(dates);
        const [from, to] = pick([
          ['2026-09-12', '2026-09-18'],
          ['2026-09-19', '2027-09-19'],
          ['9999-01-01', '9999-12-31'],
        ]);
        const query = {
          ...(isValidSearchText(q) ? { q } : {}),
          date,
          ...(date === 'custom' ? { from, to } : {}),
        };
        const expected = await reference(
          db,
          context,
          query.q,
          searchDateRange(context.localDate, { date, from: from!, to: to! }),
        );
        const pages = await allPages((next) =>
          catalog.searchEvents({
            areaId,
            context: context.token,
            ...query,
            limit: 30,
            ...next,
          }),
        );
        for (const page of pages)
          assert.equal(page.total, expected.length, JSON.stringify(query));
        assert.deepEqual(
          eventIds(pages),
          expected,
          JSON.stringify([clock, query]),
        );
        if (query.q && expected.length) nonEmpty++;
      }
    }
    assert.ok(nonEmpty > 60, `${nonEmpty} text searches found something`);
  } finally {
    await db
      .deleteFrom('catalog_events')
      .where('id', 'like', 'generated:%')
      .execute();
  }
}

interface PlanNode {
  'Relation Name'?: string;
  'Actual Rows': number;
  'Actual Loops': number;
  'Rows Removed by Filter'?: number;
  Plans?: PlanNode[];
}
// The most rows that any single scan of the events reads, over all its loops.
function rowsRead(node: PlanNode): number {
  const own =
    node['Relation Name'] === 'catalog_events'
      ? (node['Actual Rows'] + (node['Rows Removed by Filter'] ?? 0)) *
        node['Actual Loops']
      : 0;
  return Math.max(own, ...(node.Plans ?? []).map(rowsRead));
}
// Counts work instead of timing it: the statements of each request, the rows they
// read and the columns they return, with many past events in the area.
export async function verifyQueryCost(db: Kysely<Database>, url: string) {
  await seedDemo(db, url, '2026-09-18');
  const statements: { sql: string; parameters: unknown[] }[] = [];
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  const logged = new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
    log({ level, query }) {
      if (level === 'query')
        statements.push({
          sql: query.sql,
          parameters: [...query.parameters],
        });
    },
  });
  try {
    const past = eventFixture('', 'Past event');
    await sql`insert into catalog_events (id, area_id, summary, order_key)
      select id, ${areaId}, ${JSON.stringify(past)}::jsonb || jsonb_build_object('id', id, 'schedule', jsonb_build_object('kind', 'date-only', 'date', date, 'timezone', ${timezone}::text)), '0:' || date || ':0'
      from (select 'past:' || n as id, to_char(date '2026-09-17' - n % 300, 'YYYY-MM-DD') as date from generate_series(1, 3000) as n) as past`.execute(
      db,
    );
    await sql`analyze catalog_events`.execute(db);
    const catalog = createCatalog(
      logged,
      true,
      () => new Date('2026-09-18T20:00:00Z'),
    );
    const { context } = await catalog.discoveryContext(areaId);
    const base = { areaId, context: context.token };
    const listing = { ...base, date: 'default' as const };
    const cursor = (await catalog.discoveryEvents(listing)).nextCursor!;
    const searchCursor = (await catalog.searchEvents(base)).nextCursor!;
    const requests: [string, () => Promise<unknown>][] = [
      ['default', () => catalog.discoveryEvents(listing)],
      ['next page', () => catalog.discoveryEvents({ ...listing, cursor })],
      ['today', () => catalog.discoveryEvents({ ...base, date: 'today' })],
      ['weekend', () => catalog.discoveryEvents({ ...base, date: 'weekend' })],
      ['search', () => catalog.searchEvents(base)],
      [
        'next search page',
        () => catalog.searchEvents({ ...base, cursor: searchCursor }),
      ],
      ['time', () => catalog.searchEvents({ ...base, time: 'afternoon' })],
      ['text', () => catalog.searchEvents({ ...base, q: 'music' })],
      ['no match', () => catalog.searchEvents({ ...base, q: 'zzqqxx' })],
    ];
    for (const [name, request] of requests) {
      statements.length = 0;
      await request();
      // Each statement, begin and commit included, is a trip to the database.
      assert.equal(statements.length, 1, name);
      for (const statement of [...statements]) {
        const plan = await pool.query<{ 'QUERY PLAN': [{ Plan: PlanNode }] }>(
          `explain (analyze, format json) ${statement.sql}`,
          statement.parameters,
        );
        const read = rowsRead(plan.rows[0]!['QUERY PLAN'][0].Plan);
        // The area has 66 demo events; the 3,000 past ones must not be read.
        assert.ok(read <= 66, `${name} reads ${read} rows: ${statement.sql}`);
        // Text is prepared when an event is written, not on each request.
        assert.doesNotMatch(statement.sql, /normalize|regexp/, name);
        const { fields } = await pool.query(
          statement.sql,
          statement.parameters,
        );
        assert.ok(
          fields.every((field) => field.name !== 'search_text'),
          `${name} returns the stored search text`,
        );
      }
    }
  } finally {
    await logged.destroy();
    await db
      .deleteFrom('catalog_events')
      .where('id', 'like', 'past:%')
      .execute();
    await sql`analyze catalog_events`.execute(db);
  }
}
