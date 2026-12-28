import type { EventDetails, EventSummary } from '@mireqo/contracts';
import {
  Kysely,
  PostgresDialect,
  sql,
  type Generated,
  type GeneratedAlways,
} from 'kysely';
import pg from 'pg';
import { describeError } from '../error-log.ts';
export interface Database {
  browse_areas: {
    id: string;
    name: string;
    administrative_context: string;
    kind: 'municipality' | 'city';
    country: 'MX';
    timezone: 'America/Mexico_City';
    reference_date: string;
    dataset_version: string;
  };
  catalog_events: {
    id: string;
    area_id: string;
    summary: EventSummary;
    details: Generated<EventDetails | null>;
    order_key: string;
    // As long as the event's own text, so catalog queries never select it.
    search_text: GeneratedAlways<string>;
  };
  catalog_source_records: {
    source: string;
    source_record_id: string;
    event_id: string;
    is_demo: boolean;
  };
  import_runs: {
    id: Generated<number>;
    source: string;
    status: 'running' | 'succeeded' | 'failed' | 'interrupted';
    started_at: Generated<Date>;
    finished_at: Date | null;
    error_code: string | null;
  };
  fixture_state: { source: string; executions: number };
}
export const defaultTimeouts = {
  connectionTimeoutMillis: 1500,
  statement_timeout: 2000,
  query_timeout: 2500,
};
// A migration may rewrite a filled table, which takes longer than any request.
export const migrationTimeouts = {
  ...defaultTimeouts,
  statement_timeout: 600_000,
  query_timeout: 605_000,
};
export function connect(url: string, timeouts = defaultTimeouts) {
  const pool = new pg.Pool({
    connectionString: url,
    max: 5,
    // Opening a connection makes the first request after a pause slow. No longer
    // and no `min`: when a network silently drops an idle connection, the next
    // request that gets it fails.
    idleTimeoutMillis: 60_000,
    ...timeouts,
  });
  // Without a listener, Node ends the process when a connection is lost. The pool
  // only listens to idle connections, so each one is also followed while in use.
  pool.on('connect', (client) =>
    client.on('error', (error) =>
      console.error(
        JSON.stringify({
          code: 'DATABASE_CONNECTION_LOST',
          error: describeError(error),
        }),
      ),
    ),
  );
  // After `query_timeout` the connection still waits for its answer, and the pool
  // would hand it out again. Ending it here makes the pool drop it. A query that
  // the server canceled has been answered, so that connection stays.
  pool.on('release', (_error, client) => {
    if ('_activeQuery' in client && client._activeQuery) void client.end();
  });
  // Repeats what the connection itself has just reported.
  pool.on('error', () => {});
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
// One statement, because each one waits for a trip to the database. It fails when a
// table, a column or PostGIS is missing; tables without rows are fine.
export async function ready(db: Kysely<Database>) {
  await db
    .selectNoFrom((eb) => [
      eb.exists(eb.selectFrom('import_runs').select('id')).as('runs'),
      eb.exists(eb.selectFrom('browse_areas').select('id')).as('areas'),
      eb
        .exists(
          eb
            .selectFrom('catalog_events')
            .select(['id', 'details', 'search_text']),
        )
        .as('events'),
      eb
        .exists(eb.selectFrom('catalog_source_records').select('event_id'))
        .as('sources'),
      sql<string>`postgis_version()`.as('postgis'),
    ])
    .execute();
}
