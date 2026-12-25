import assert from 'node:assert/strict';
import type { Kysely } from 'kysely';
import type { EventSummary, SearchDate } from '@mireqo/contracts';
import type { Database } from '../src/db/database.ts';
import { seedDemo } from '../src/db/demo.ts';
import { createCatalog, orderKey } from '../src/catalog.ts';

const timezone = 'America/Mexico_City';
const exact = (startsAt: string): EventSummary['schedule'] => ({
  kind: 'exact',
  startsAt,
  timezone,
});
const day = (date: string): EventSummary['schedule'] => ({
  kind: 'date-only',
  date,
  timezone,
});
// Listed in catalog order. Mexico City is UTC-6.
const schedules = {
  'dec31-date': day('2026-12-31'),
  'dec31-last': exact('2027-01-01T05:59:59.999Z'),
  'jan01-first': exact('2027-01-01T06:00:00Z'),
  'jan03-last': exact('2027-01-04T05:59:59.999Z'),
  'jan04-date': day('2027-01-04'),
  'jan04-first': exact('2027-01-04T06:00:00Z'),
  'feb01-date': day('2027-02-01'),
};
type Name = keyof typeof schedules;
const every = Object.keys(schedules) as Name[];
type Expected = Partial<Record<SearchDate, Name[]>>;

// Relative dates across local midnight at a year, week and month end.
export async function verifySearchBoundaries(
  db: Kysely<Database>,
  url: string,
) {
  await seedDemo(db, url, '2026-12-31');
  try {
    for (const [name, schedule] of Object.entries(schedules)) {
      const summary: EventSummary = {
        id: `boundary:${name}`,
        title: `Zqb ${name}`,
        areaId: 'coacalco',
        image: null,
        venue: null,
        neighborhood: null,
        category: null,
        schedule,
        price: { kind: 'unknown' },
        status: 'scheduled',
        updatedAt: '2026-12-31T12:00:00Z',
      };
      await db
        .insertInto('catalog_events')
        .values({
          id: summary.id,
          area_id: summary.areaId,
          summary,
          order_key: orderKey(summary),
        })
        .execute();
    }
    const cases: [string, string, Expected][] = [
      [
        '2027-01-01T05:59:59.999Z',
        '2026-12-31',
        {
          any: every,
          today: ['dec31-date', 'dec31-last'],
          tomorrow: ['jan01-first'],
          weekend: ['jan03-last'],
          week: ['dec31-date', 'dec31-last', 'jan01-first', 'jan03-last'],
          'next-week': ['jan04-date', 'jan04-first'],
        },
      ],
      [
        '2027-01-01T06:00:00.000Z',
        '2027-01-01',
        {
          any: every.slice(2),
          today: ['jan01-first'],
          tomorrow: [],
          week: ['jan01-first', 'jan03-last'],
          'next-week': ['jan04-date', 'jan04-first'],
        },
      ],
      [
        '2027-02-01T05:59:59.999Z',
        '2027-01-31',
        {
          today: [],
          tomorrow: ['feb01-date'],
          weekend: [],
          week: [],
          'next-week': ['feb01-date'],
        },
      ],
    ];
    for (const [instant, localDate, expected] of cases) {
      const catalog = createCatalog(db, true, () => new Date(instant));
      const { context } = await catalog.discoveryContext('coacalco');
      assert.equal(context.localDate, localDate);
      for (const [date, names] of Object.entries(expected)) {
        const page = await catalog.searchEvents({
          areaId: 'coacalco',
          context: context.token,
          q: 'zqb',
          date: date as SearchDate,
          limit: 30,
        });
        assert.deepEqual(
          page.items.map((event) => event.id),
          names.map((name) => `boundary:${name}`),
          `${instant} ${date}`,
        );
        assert.equal(page.total, names.length);
      }
    }
  } finally {
    await db
      .deleteFrom('catalog_events')
      .where('id', 'like', 'boundary:%')
      .execute();
  }
}
