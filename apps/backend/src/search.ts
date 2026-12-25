import { sql, type Kysely } from 'kysely';
import {
  isValidSearchRequest,
  parseSearchEventsResponse,
  searchCriteria,
  SEARCH_COMBINING_MARKS,
  type SearchCriteria,
  type SearchEventsQuery,
  type SearchEventsResponse,
} from '@mireqo/contracts';
import type { Database } from './db/database.ts';
import { CatalogError, toArea } from './catalog-model.ts';
import { hoursOfDay, searchDateRange } from './discovery-date.ts';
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
  type EventFilter,
} from './browsing.ts';
import type { Signer } from './signing.ts';

export interface Search {
  searchEvents(query: SearchEventsQuery): Promise<SearchEventsResponse>;
}
// The SQL form of the shared normalizeSearchText rule, with a space before every
// word. The builtin pg_c_utf8 collation gives the same Unicode letters and case
// mapping on every host.
const searchableText = sql<string>`' ' || regexp_replace(replace(lower(normalize(regexp_replace(normalize(concat_ws(' ', summary->>'title', summary->>'venue', summary->>'neighborhood', summary->>'category', details->>'description'), NFD), ${SEARCH_COMBINING_MARKS}, '', 'g'), NFC) collate "pg_c_utf8"), 'ς', 'σ'), '[^[:alpha:]0-9]+', ' ', 'g')`;

// Every query word must start a word of the event. strpos compares literally, so
// query text can never act as a pattern. `offset 0` keeps PostgreSQL from
// inlining the document, which would rebuild it for every query word.
function matchingText(events: EventFilter, q: string): EventFilter {
  const words = [...new Set(q.split(' '))];
  return events.where(
    sql<boolean>`(select bool_and(strpos(event.document, ' ' || query.word) > 0) from (select ${searchableText} as document offset 0) as event, unnest(${words}::text[]) as query(word))`,
  );
}
function matching(
  events: EventFilter,
  { q, category, price, time }: SearchCriteria,
  timezone: string,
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
      // Total and items observe the same snapshot.
      return db
        .transaction()
        .setIsolationLevel('repeatable read')
        .execute(async (trx) => {
          const row = await areaRow(trx, query.areaId);
          const context = readContext(signer, query.context, row, clock());
          const range = searchDateRange(context.localDate, criteria);
          const events = areaEvents(trx, row.id);
          const filtered = matching(
            range
              ? withinDates(events, range, row.timezone)
              : upcoming(events, context),
            criteria,
            row.timezone,
          );
          const { total } = await filtered
            .select(sql<string>`count(*)`.as('total'))
            .executeTakeFirstOrThrow();
          const identity = JSON.stringify({
            context: query.context,
            query: criteria,
            order: 'local-date-id-v1',
          });
          return parseSearchEventsResponse({
            area: toArea(row),
            ...(await eventPage(filtered, signer, identity, query)),
            demo: demoProvenance(row),
            context,
            total: Number(total),
            query: criteria,
          });
        });
    },
  };
}
