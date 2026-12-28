import { sql, type Kysely } from 'kysely';
import {
  isValidDiscoveryFilters,
  parseDiscoveryContextResponse,
  parseDiscoveryEventsResponse,
  type DiscoveryContext,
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
      const context: DiscoveryContext = {
        token: '',
        asOf: now.toISOString(),
        localDate: localDate(now, row.timezone),
        expiresAt: new Date(now.getTime() + 86400000).toISOString(),
      };
      context.token = signer.sign({
        type: 'context',
        areaId,
        version: row.dataset_version,
        ...context,
        token: undefined,
      });
      return parseDiscoveryContextResponse({
        area: toArea(row),
        context,
        demo: demoProvenance(row),
      });
    },
    async discoveryEvents(query) {
      requireDemoCatalog(enabled);
      if (!isValidDiscoveryFilters(query)) throw invalidContext();
      return db
        .transaction()
        .setIsolationLevel('repeatable read')
        .execute(async (trx) => {
          const row = await areaRow(trx, query.areaId);
          const context = readContext(signer, query.context, row, clock());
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
          // The app opens a full list with the events of its Discover section,
          // so discovery and search must filter and order alike.
          // `pnpm test:integration` compares them.
          let filtered = areaEvents(trx, row.id);
          filtered = range
            ? withinDates(filtered, range)
            : upcoming(filtered, context);
          const category =
            query.category ??
            (query.collection === 'music' ? 'music' : undefined);
          if (category)
            filtered = filtered.where(
              sql<string>`summary->>'category'`,
              '=',
              categoryLabels[category],
            );
          if (query.collection === 'free')
            filtered = filtered.where(
              sql<string>`summary->'price'->>'kind'`,
              '=',
              'free',
            );
          const identity = JSON.stringify({
            context: query.context,
            filters,
            order: 'local-date-id-v1',
          });
          return parseDiscoveryEventsResponse({
            area: toArea(row),
            ...(await eventPage(filtered, signer, identity, query)),
            demo: demoProvenance(row),
            context,
            filters,
          });
        });
    },
  };
}
