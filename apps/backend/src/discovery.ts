import { sql, type Kysely } from 'kysely';
import {
  isValidDiscoveryFilters,
  parseDiscoveryContextResponse,
  parseDiscoveryEventsResponse,
  type DiscoveryContextResponse,
  type DiscoveryEventsQuery,
  type DiscoveryEventsResponse,
} from '@mireqo/contracts';
import type { Database } from './db/database.ts';
import { toArea } from './catalog-model.ts';
import { dateRange, localDate } from './discovery-date.ts';
import {
  areaEvents,
  areaRow,
  categoryLabels,
  demoProvenance,
  eventPage,
  readContext,
  requireDemoCatalog,
  upcoming,
  withinDates,
} from './browsing.ts';
import { invalidContext, type Signer } from './signing.ts';
export interface Discovery {
  discoveryContext(areaId: string): Promise<DiscoveryContextResponse>;
  discoveryEvents(
    query: DiscoveryEventsQuery,
  ): Promise<DiscoveryEventsResponse>;
}
export function createDiscovery(
  db: Kysely<Database>,
  enabled: boolean,
  clock: () => Date,
  signer: Signer,
): Discovery {
  return {
    async discoveryContext(areaId) {
      requireDemoCatalog(enabled);
      const row = await areaRow(db, areaId);
      const now = clock();
      const instant = {
        asOf: now.toISOString(),
        localDate: localDate(now, row.timezone),
      };
      const token = signer.sign({
        type: 'context',
        areaId,
        version: row.dataset_version,
        ...instant,
        expiresAt: new Date(now.getTime() + 86400000).toISOString(),
      });
      return parseDiscoveryContextResponse({
        area: toArea(row),
        context: { token, ...instant },
        demo: demoProvenance(row),
      });
    },
    async discoveryEvents(query) {
      requireDemoCatalog(enabled);
      if (!isValidDiscoveryFilters(query)) throw invalidContext();
      const { context, version } = readContext(signer, query, clock());
      const filters = {
        date: query.date,
        category: query.category ?? null,
        collection: query.collection ?? null,
      };
      const mode =
        query.collection === 'today' || query.collection === 'weekend'
          ? query.collection
          : query.date;
      const range = dateRange(context.localDate, mode);
      let events = areaEvents(db, query.areaId);
      events = range ? withinDates(events, range) : upcoming(events, context);
      const category =
        query.category ?? (query.collection === 'music' ? 'music' : undefined);
      if (category)
        events = events.where(
          sql<string>`summary->>'category'`,
          '=',
          categoryLabels[category],
        );
      if (query.collection === 'free')
        events = events.where(
          sql<string>`summary->'price'->>'kind'`,
          '=',
          'free',
        );
      const identity = JSON.stringify({ context: query.context, filters });
      return parseDiscoveryEventsResponse({
        ...(await eventPage(db, signer, query, {
          version,
          identity,
          events,
          counted: false,
        })),
        context,
        filters,
      });
    },
  };
}
