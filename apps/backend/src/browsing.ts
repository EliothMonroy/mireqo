import { sql, type Kysely, type SelectQueryBuilder } from 'kysely';
import type { DiscoveryCategory, DiscoveryContext } from '@mireqo/contracts';
import type { Database } from './db/database.ts';
import { CatalogError, toArea } from './catalog-model.ts';
import { invalidContext, type Signer } from './signing.ts';

// Rules shared by the context-bound listings: discovery and search.
export const categoryLabels: Record<DiscoveryCategory, string> = {
  music: 'Music',
  market: 'Market',
  art: 'Art',
  outdoors: 'Outdoors',
};
export function requireDemoCatalog(enabled: boolean) {
  if (!enabled)
    throw new CatalogError(
      503,
      'CATALOG_UNAVAILABLE',
      'Demo catalog is available only in local development',
    );
}
// The areas that the app offers.
export const areaIds = ['coacalco', 'tultitlan', 'mexico-city'];
const areaNotFound = () =>
  new CatalogError(404, 'AREA_NOT_FOUND', 'Area not found');
export async function areaRow(db: Kysely<Database>, id: string) {
  const row = await db
    .selectFrom('browse_areas')
    .selectAll()
    .where('id', '=', id)
    .where('id', 'in', areaIds)
    .executeTakeFirst();
  if (!row) throw areaNotFound();
  return row;
}
export function demoProvenance(row: Database['browse_areas']) {
  return {
    isDemo: true as const,
    referenceDate: row.reference_date,
    datasetVersion: row.dataset_version,
  };
}
// Checks everything that needs no database. The returned version is that of the
// dataset the context was issued for; eventPage compares it with the stored one.
export function readContext(
  signer: Signer,
  { areaId, context: token }: { areaId: string; context: string },
  now: Date,
): { context: DiscoveryContext; version: unknown } {
  if (!areaIds.includes(areaId)) throw areaNotFound();
  const raw = signer.read(token);
  if (
    raw.type !== 'context' ||
    raw.areaId !== areaId ||
    typeof raw.asOf !== 'string' ||
    typeof raw.localDate !== 'string' ||
    typeof raw.expiresAt !== 'string' ||
    Date.parse(raw.expiresAt) <= now.getTime()
  )
    throw invalidContext();
  return {
    context: { token, asOf: raw.asOf, localDate: raw.localDate },
    version: raw.version,
  };
}
export function areaEvents(db: Kysely<Database>, areaId: string) {
  return db.selectFrom('catalog_events').where('area_id', '=', areaId);
}
export type EventFilter = SelectQueryBuilder<
  Database,
  'catalog_events',
  object
>;
// order_key starts with `0:<local date>:`, then 0 for date-only or 1 for an exact
// time; unannounced events have `1`. A calendar range is thus an index range. The
// date is local to the event, and events share the one time zone of the areas.
export function withinDates(
  events: EventFilter,
  range: { start: string; end: string },
): EventFilter {
  return events
    .where('order_key', '>=', `0:${range.start}`)
    .where('order_key', '<', `0:${range.end}:2`);
}
// Default eligibility: not yet started, date-only through its day, or unannounced.
// Later days cannot have started, so only today's rows need the exact instant.
export function upcoming(
  events: EventFilter,
  context: DiscoveryContext,
): EventFilter {
  return events
    .where('order_key', '>=', `0:${context.localDate}`)
    .where(
      sql<boolean>`(order_key > ${`0:${context.localDate}:2`} or summary->'schedule'->>'kind' = 'date-only' or (summary->'schedule'->>'startsAt')::timestamptz >= ${context.asOf}::timestamptz)`,
    );
}
function readCursor(signer: Signer, cursor: string, identity: string) {
  const { type, key, id, ...raw } = signer.read(cursor);
  if (
    type !== 'cursor' ||
    raw.identity !== identity ||
    typeof key !== 'string' ||
    typeof id !== 'string'
  )
    throw invalidContext();
  return { key, id };
}
// Pages a filtered listing in catalog order. The signed cursor is bound to the
// identity of the listing and must still name a row inside its filtered result.
// One statement reads everything: that is a single trip to the database, and the
// area, the total and the events observe the same snapshot.
export async function eventPage(
  db: Kysely<Database>,
  signer: Signer,
  {
    areaId,
    cursor,
    limit = 6,
  }: { areaId: string; cursor?: string; limit?: number },
  listing: {
    version: unknown;
    identity: string;
    events: EventFilter;
    counted: boolean;
  },
) {
  const { version, identity, events, counted } = listing;
  const after = cursor ? readCursor(signer, cursor, identity) : null;
  const remaining = after
    ? events.where(sql<boolean>`(order_key,id)>(${after.key},${after.id})`)
    : events;
  // The left join keeps the area when no event is left.
  const rows = await db
    .selectFrom('browse_areas as area')
    .leftJoinLateral(
      remaining
        .select(['id as event_id', 'summary', 'order_key'])
        .orderBy('order_key')
        .orderBy('id')
        .limit(limit + 1)
        .as('page'),
      (join) => join.onTrue(),
    )
    .selectAll()
    .$if(counted, (query) =>
      query.select(
        events.select(sql<string>`count(*)`.as('count')).as('total'),
      ),
    )
    .select(({ exists, lit }) =>
      (after
        ? exists(
            events
              .select('id')
              .where('id', '=', after.id)
              .where('order_key', '=', after.key),
          )
        : lit(true)
      ).as('cursor_valid'),
    )
    .where('area.id', '=', areaId)
    .orderBy('page.order_key')
    .orderBy('page.event_id')
    .execute();
  const area = rows[0];
  if (!area) throw areaNotFound();
  if (area.dataset_version !== version || !area.cursor_valid)
    throw invalidContext();
  const page = rows.slice(0, limit);
  const last = page.at(-1)!;
  return {
    area: toArea(area),
    demo: demoProvenance(area),
    items: page.flatMap((row) => row.summary ?? []),
    nextCursor:
      rows.length > limit
        ? signer.sign({
            type: 'cursor',
            identity,
            key: last.order_key,
            id: last.event_id,
          })
        : null,
    ...(counted && { total: Number(area.total) }),
  };
}
