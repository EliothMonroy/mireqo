import { connect } from '../src/db/database.ts';
// The API gives up on a slow query quickly. Tests wait instead: on a busy machine
// the emulated database can stall for longer than that without anything being wrong.
export function connectForTest(url: string) {
  return connect(url, {
    connectionTimeoutMillis: 30_000,
    statement_timeout: 60_000,
    query_timeout: 65_000,
  });
}
