import { QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { createSavedStore, type SavedStorage } from '../data/saved-store';
import type { EventSnapshot } from '../domain/saved-event';

/** The small values a phone keeps, such as preferences. */
export function memory(stored: Record<string, string> = {}) {
  const values = new Map(Object.entries(stored));
  return {
    values,
    initialize: jest.fn(async () => {}),
    read: jest.fn(async (key: string) => values.get(key) ?? null),
    write: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
  };
}

/** The database's transaction, on a phone that has `version` of a table. */
export const fakeTransaction = (version: number | null) => ({
  execAsync: jest.fn(async () => {}),
  getFirstAsync: jest.fn(async () => ({ version })),
  runAsync: jest.fn(async () => {}),
});

/** A saved store that has `events` on its phone. It still has to be hydrated. */
export const savedStore = (
  events: EventSnapshot[] = [],
  write: SavedStorage['write'] = async () => {},
) =>
  createSavedStore({
    initialize: async () => {},
    read: async () =>
      events.map((event) => ({
        id: event.event.id,
        snapshot: JSON.stringify(event),
      })),
    write,
  });

// Cleared after each test, so that no cache timer keeps Jest open.
const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

/** A query client that neither retries nor forgets. */
export function testClient(queries: DefaultOptions['queries'] = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, ...queries } },
  });
  clients.push(client);
  return client;
}
