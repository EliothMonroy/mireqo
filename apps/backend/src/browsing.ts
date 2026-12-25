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
export async function areaRow(trx: Kysely<Database>, id: string) {
  const row = await trx
    .selectFrom('browse_areas')
    .selectAll()
    .where('id', '=', id)
    .where('id', 'in', ['coacalco', 'tultitlan', 'mexico-city'])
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
  return {
    token,
    asOf: raw.asOf,
    localDate: raw.localDate,
    expiresAt: raw.expiresAt,
  };
}
export function areaEvents(trx: Kysely<Database>, areaId: string) {
  return trx.selectFrom('catalog_events').where('area_id', '=', areaId);
}
export type EventFilter = SelectQueryBuilder<
  Database,
  'catalog_events',
  object
>;
// Calendar membership is computed in the selected area's timezone. Date-only
// schedules never become instants, and unannounced dates cannot match ranges.
export function withinDates(
  events: EventFilter,
  range: { start: string; end: string },
  timezone: string,
): EventFilter {
  const eventDate = sql<string>`case when summary->'schedule'->>'kind' = 'date-only' then summary->'schedule'->>'date' when summary->'schedule'->>'kind' = 'exact' then to_char((summary->'schedule'->>'startsAt')::timestamptz at time zone ${timezone}, 'YYYY-MM-DD') else null end`;
  return events
    .where(eventDate, '>=', range.start)
    .where(eventDate, '<=', range.end);
}
// Default eligibility: not yet started, date-only through its day, or unannounced.
export function upcoming(
  events: EventFilter,
  context: DiscoveryContext,
): EventFilter {
  return events.where(
    sql<boolean>`case summary->'schedule'->>'kind' when 'unannounced' then true when 'date-only' then summary->'schedule'->>'date' >= ${context.localDate} when 'exact' then (summary->'schedule'->>'startsAt')::timestamptz >= ${context.asOf}::timestamptz else false end`,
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
    .selectAll()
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
