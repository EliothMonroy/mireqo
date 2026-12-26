import { getEventDetails } from './event-details';
import { detailSnapshot } from '../domain/saved-event';
import type { SavedStore } from './saved-store';

// One refresh at a time for each store: a later one waits for the earlier one.
const queues = new WeakMap<SavedStore, Promise<unknown>>();

/**
 * Reads current details of saved events, one request after another. Events that
 * fail keep their snapshot and are counted.
 */
export function refreshSavedEvents(
  store: SavedStore,
  ids: string[],
  // Limits each request of a refresh that nobody is watching.
  timeout?: number,
): Promise<{ failures: number; missing: number }> {
  const run = async () => {
    let failures = 0;
    let missing = 0;
    for (const id of ids) {
      if (!store.getSnapshot().entries[id]) continue;
      // Each response carries the membership revision at request start.
      const revision = store.revision(id);
      const abort = timeout ? new AbortController() : undefined;
      const timer = abort && setTimeout(() => abort.abort(), timeout);
      try {
        store.enrich(
          detailSnapshot(await getEventDetails(id, abort?.signal)),
          revision,
        );
      } catch (error) {
        failures++;
        if (
          error instanceof Error &&
          'code' in error &&
          error.code === 'NOT_FOUND'
        )
          missing++;
      } finally {
        clearTimeout(timer);
      }
    }
    return { failures, missing };
  };
  const result = (queues.get(store) ?? Promise.resolve()).then(run);
  queues.set(
    store,
    result.catch(() => {}),
  );
  return result;
}
