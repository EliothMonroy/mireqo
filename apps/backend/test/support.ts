import { sql, type Kysely } from 'kysely';
import type { EventDetails, EventSummary } from '@mireqo/contracts';
import type { Database } from '../src/db/database.ts';
import { orderKey } from '../src/catalog.ts';

export const timezone = 'America/Mexico_City';

export function eventFixture(
  id: string,
  title: string,
  changes: Partial<EventSummary> = {},
): EventSummary {
  return {
    id,
    title,
    areaId: 'coacalco',
    image: null,
    venue: null,
    neighborhood: null,
    category: null,
    schedule: { kind: 'date-only', date: '2026-10-10', timezone },
    price: { kind: 'unknown' },
    status: 'scheduled',
    updatedAt: '2026-09-18T12:00:00Z',
    ...changes,
  };
}
export async function insertEvent(
  db: Kysely<Database>,
  summary: EventSummary,
  details: EventDetails | null = null,
) {
  await db
    .insertInto('catalog_events')
    .values({
      id: summary.id,
      area_id: summary.areaId,
      summary,
      details,
      order_key: orderKey(summary),
    })
    .execute();
}
export async function withoutCatalogEvents(
  db: Kysely<Database>,
  run: () => Promise<void>,
) {
  await sql`alter table catalog_events rename to catalog_events_unavailable`.execute(
    db,
  );
  try {
    await run();
  } finally {
    await sql`alter table catalog_events_unavailable rename to catalog_events`.execute(
      db,
    );
  }
}
export async function allPages<Page extends { nextCursor: string | null }>(
  load: (next: { cursor?: string }) => Promise<Page>,
): Promise<Page[]> {
  const pages = [await load({})];
  for (let cursor; (cursor = pages.at(-1)!.nextCursor);)
    pages.push(await load({ cursor }));
  return pages;
}
export const eventIds = (pages: { items: EventSummary[] }[]) =>
  pages.flatMap((page) => page.items.map((event) => event.id));

// What the demo seed and the jobs write, to prove that nothing changed.
export async function snapshot(db: Kysely<Database>) {
  return {
    areas: await db
      .selectFrom('browse_areas')
      .selectAll()
      .orderBy('id')
      .execute(),
    events: await db
      .selectFrom('catalog_events')
      .selectAll()
      .orderBy('id')
      .execute(),
    sources: await db
      .selectFrom('catalog_source_records')
      .selectAll()
      .orderBy('source')
      .orderBy('source_record_id')
      .execute(),
    fixtures: await db
      .selectFrom('fixture_state')
      .selectAll()
      .orderBy('source')
      .execute(),
  };
}
