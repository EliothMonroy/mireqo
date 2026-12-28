import { sql, type Kysely, type SelectQueryBuilder } from 'kysely';
import type { DiscoveryCategory, DiscoveryContext } from '@mireqo/contracts';
import type { Database } from './db/database.ts';
import { CatalogError } from './catalog-model.ts';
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
export async function areaRow(trx: Kysely<Database>, id: string) {
  const row = await trx
    .selectFrom('browse_areas')
    .selectAll()
    .where('id', '=', id)
    .where('id', 'in', areaIds)
    .executeTakeFirst();
  if (!row) throw new CatalogError(404, 'AREA_NOT_FOUND', 'Area not found');
  return row;
}
export function demoProvenance(row: Database['browse_areas']) {
  return {
    isDemo: true as const,
    referenceDate: row.reference_date,
    datasetVersion: row.dataset_version,
  };
}
export function readContext(
  signer: Signer,
  token: string,
  row: Database['browse_areas'],
  now: Date,
): DiscoveryContext {
  const raw = signer.read(token);
  if (
    raw.type !== 'context' ||
    raw.areaId !== row.id ||
    raw.version !== row.dataset_version ||
    typeof raw.asOf !== 'string' ||
    typeof raw.localDate !== 'string' ||
    typeof raw.expiresAt !== 'string' ||
    Date.parse(raw.expiresAt) <= now.getTime()
  )
    throw invalidContext();
  return { token, asOf: raw.asOf, localDate: raw.localDate };
}
export function areaEvents(trx: Kysely<Database>, areaId: string) {
  return trx.selectFrom('catalog_events').where('area_id', '=', areaId);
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
// Pages a filtered listing in catalog order. The signed cursor is bound to the
// identity of the listing and must still name a row inside its filtered result.
export async function eventPage(
  filtered: EventFilter,
  signer: Signer,
  identity: string,
  { cursor, limit = 6 }: { cursor?: string; limit?: number },
) {
  let remaining = filtered;
  if (cursor) {
    const after = signer.read(cursor);
    if (
      after.type !== 'cursor' ||
      after.identity !== identity ||
      typeof after.key !== 'string' ||
      typeof after.id !== 'string'
    )
      throw invalidContext();
    const boundary = await filtered
      .select('id')
      .where('id', '=', after.id)
      .where('order_key', '=', after.key)
      .executeTakeFirst();
    if (!boundary) throw invalidContext();
    remaining = remaining.where(
      sql<boolean>`(order_key,id)>(${after.key},${after.id})`,
    );
  }
  const rows = await remaining
    .select(['id', 'summary', 'order_key'])
    .orderBy('order_key')
    .orderBy('id')
    .limit(limit + 1)
    .execute();
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => row.summary),
    nextCursor:
      rows.length > limit && last
        ? signer.sign({
            type: 'cursor',
            identity,
            key: last.order_key,
            id: last.id,
          })
        : null,
  };
}
