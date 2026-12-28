import type { Kysely } from 'kysely';
import {
  parseEventDetailsResponse,
  type EventDetailsBatchResponse,
  type EventDetailsResponse,
  type Area,
} from '@mireqo/contracts';
import { createDiscovery, type Discovery } from './discovery.ts';
import { createSearch, type Search } from './search.ts';
import { createSigner } from './signing.ts';
import { areaIds, demoProvenance, requireDemoCatalog } from './browsing.ts';
import type { Database } from './db/database.ts';
import { CatalogError, toArea } from './catalog-model.ts';
export interface Catalog extends Discovery, Search {
  eventDetails(eventId: string): Promise<EventDetailsResponse>;
  // Leaves an event out when its stored data is invalid, and tells the caller.
  eventDetailsBatch(
    eventIds: string[],
    onInvalid: (eventId: string, error: unknown) => void,
  ): Promise<EventDetailsBatchResponse>;
  areas(): Promise<{ items: Area[] }>;
}
// Lexicographic keys: local calendar date, then date-only before exact local time;
// unannounced follows all dated entries. No fabricated instant for date-only.
export function orderKey(event: Database['catalog_events']['summary']): string {
  const schedule = event.schedule;
  if (schedule.kind === 'unannounced') return '1';
  if (schedule.kind === 'date-only') return `0:${schedule.date}:0`;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: schedule.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(schedule.startsAt));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `0:${get('year')}-${get('month')}-${get('day')}:1:${get('hour')}:${get('minute')}:${get('second')}.${String(new Date(schedule.startsAt).getUTCMilliseconds()).padStart(3, '0')}`;
}
export function createCatalog(
  db: Kysely<Database>,
  enabled: boolean,
  clock: () => Date = () => new Date(),
): Catalog {
  // Search accepts the contexts that discovery issues.
  const signer = createSigner();
  const guard = () => requireDemoCatalog(enabled);
  // A single joined statement observes events and dataset metadata together.
  const detailRows = (eventIds: string[]) =>
    db
      .selectFrom('catalog_events as event')
      .innerJoin('browse_areas as area', 'area.id', 'event.area_id')
      .selectAll('area')
      .select(['event.id as event_id', 'event.summary', 'event.details'])
      .where('event.id', 'in', eventIds)
      .where('area.id', 'in', areaIds);
  type DetailRow = Awaited<
    ReturnType<ReturnType<typeof detailRows>['execute']>
  >[number];
  function toDetails(row: DetailRow): EventDetailsResponse {
    return parseEventDetailsResponse({
      event: row.summary,
      area: toArea(row),
      demo: demoProvenance(row),
      details: row.details ?? {
        endsAt: null,
        description: null,
        address: null,
        externalUrl: null,
      },
    });
  }
  return {
    ...createDiscovery(db, enabled, clock, signer),
    ...createSearch(db, enabled, clock, signer),
    async eventDetails(eventId) {
      guard();
      const row = await detailRows([eventId]).executeTakeFirst();
      if (!row)
        throw new CatalogError(404, 'EVENT_NOT_FOUND', 'Event not found');
      return toDetails(row);
    },
    async eventDetailsBatch(eventIds, onInvalid) {
      guard();
      const rows = new Map(
        (await detailRows(eventIds).execute()).map((row) => [
          row.event_id,
          row,
        ]),
      );
      const items: EventDetailsResponse[] = [];
      const missing: string[] = [];
      for (const id of eventIds) {
        const row = rows.get(id);
        if (!row) {
          missing.push(id);
          continue;
        }
        try {
          items.push(toDetails(row));
        } catch (error) {
          // In neither list, because the event does exist.
          onInvalid(id, error);
        }
      }
      return { items, missing };
    },
    async areas() {
      guard();
      return {
        items: (
          await db
            .selectFrom('browse_areas')
            .selectAll()
            .where('id', 'in', areaIds)
            .orderBy('name')
            .execute()
        ).map(toArea),
      };
    },
  };
}
