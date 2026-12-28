import { sql, type Expression, type Kysely } from 'kysely';
import {
  isValidSearchRequest,
  parseSearchEventsResponse,
  searchCriteria,
  type SearchCriteria,
  type SearchEventsQuery,
  type SearchEventsResponse,
} from '@mireqo/contracts';
import type { Database } from './db/database.ts';
import { CatalogError } from './catalog-model.ts';
import { hoursOfDay, searchDateRange } from './discovery-date.ts';
import {
  areaEvents,
  categoryLabels,
  eventPage,
  readContext,
  requireDemoCatalog,
  upcoming,
  withinDates,
  type EventFilter,
} from './browsing.ts';
import type { Signer } from './signing.ts';

export interface Search {
  searchEvents(query: SearchEventsQuery): Promise<SearchEventsResponse>;
}
// Every query word must start a word of the event. search_text holds the event's
// words by the same rule that normalized q, each after a space (migration 005).
// strpos compares literally, so query text can never act as a pattern.
function matchingText(events: EventFilter, q: string): EventFilter {
  const words = [...new Set(q.split(' '))];
  return events.where((eb) =>
    eb.and(words.map((w) => sql<boolean>`strpos(search_text, ${` ${w}`}) > 0`)),
  );
}
function matching(
  events: EventFilter,
  { q, category, price, time }: SearchCriteria,
  timezone: Expression<string>,
): EventFilter {
  let filtered = q === null ? events : matchingText(events, q);
  if (category.length)
    filtered = filtered.where(
      sql<string>`summary->>'category'`,
      'in',
      category.map((id) => categoryLabels[id]),
    );
  if (price !== 'any')
    filtered = filtered.where(
      sql<string>`summary->'price'->>'kind'`,
      'in',
      price === 'free' ? ['free'] : ['fixed', 'starting-at', 'range'],
    );
  if (time !== 'any')
    filtered = filtered.where(
      sql<boolean>`summary->'schedule'->>'kind' = 'exact' and extract(hour from (summary->'schedule'->>'startsAt')::timestamptz at time zone ${timezone}) = any(${hoursOfDay(time)}::int[])`,
    );
  return filtered;
}
export function createSearch(
  db: Kysely<Database>,
  enabled: boolean,
  clock: () => Date,
  signer: Signer,
): Search {
  return {
    async searchEvents(query) {
      requireDemoCatalog(enabled);
      if (!isValidSearchRequest(query))
        throw new CatalogError(400, 'INVALID_REQUEST', 'Invalid request');
      const criteria = searchCriteria(query);
      const { context, version } = readContext(signer, query, clock());
      const range = searchDateRange(context.localDate, criteria);
      const events = areaEvents(db, query.areaId);
      // PostgreSQL runs this subquery once. A reference to the area's row instead
      // would repeat the count for every event of the page.
      const timezone = sql<string>`(select timezone from browse_areas where id = ${query.areaId})`;
      const identity = JSON.stringify({
        context: query.context,
        query: criteria,
      });
      return parseSearchEventsResponse({
        ...(await eventPage(db, signer, query, {
          version,
          identity,
          events: matching(
            range ? withinDates(events, range) : upcoming(events, context),
            criteria,
            timezone,
          ),
          counted: true,
        })),
        context,
        query: criteria,
      });
    },
  };
}
