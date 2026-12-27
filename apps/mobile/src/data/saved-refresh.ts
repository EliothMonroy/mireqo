import { EVENT_DETAILS_BATCH_LIMIT } from '@mireqo/contracts';
import { CatalogError } from './catalog';
import { getEventDetails, getEventDetailsBatch } from './event-details';
import { detailSnapshot, validEventId } from '../domain/saved-event';
import type { SavedStore } from './saved-store';

// Without a limit, a server that never answers would never end the refresh.
const requestLimit = 15_000;
// On a slow link this many still arrive in time when a full batch does not.
const smallBatch = 10;

// One refresh at a time for each store: a later one waits for the earlier one.
const queues = new WeakMap<SavedStore, Promise<unknown>>();

/**
 * Reads current details of saved events, one batch after another. Events that
 * fail keep their snapshot and are counted. A batch that reaches the limit is
 * asked for again in small ones; if one of those does too, the refresh ends.
 */
export function refreshSavedEvents(
  store: SavedStore,
  ids: string[],
): Promise<{ failures: number; missing: number }> {
  const run = async () => {
    // The API refuses a whole batch for one ID that cannot be valid.
    const valid = ids.filter(validEventId);
    let failures = ids.length - valid.length;
    let missing = 0;
    let size = EVENT_DETAILS_BATCH_LIMIT;
    let next = 0;
    const isSaved = (id: string) => !!store.getSnapshot().entries[id];
    while (next < valid.length) {
      const start = next;
      // Each response carries the membership revisions at request start.
      const revisions = new Map<string, number>();
      for (; next < valid.length && revisions.size < size; next++) {
        const id = valid[next]!;
        if (isSaved(id)) revisions.set(id, store.revision(id));
      }
      const oneByOne = size === 1;
      if (!revisions.size) break;
      const asked = [...revisions.keys()];
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), requestLimit);
      try {
        const found = oneByOne
          ? {
              items: [await getEventDetails(asked[0]!, abort.signal, true)],
              missing: [],
            }
          : await getEventDetailsBatch(asked, abort.signal);
        store.enrichAll(
          found.items.map((item) => ({
            snapshot: detailSnapshot(item),
            revision: revisions.get(item.event.id)!,
          })),
        );
        failures += asked.length - found.items.length;
        missing += found.missing.length;
      } catch (error) {
        const problem = error instanceof CatalogError ? error : undefined;
        if (!oneByOne && problem?.apiCode === 'NOT_FOUND') {
          // An older API without the batch endpoint: ask for the same events again.
          size = 1;
          next = start;
          continue;
        }
        if (abort.signal.aborted && asked.length > smallBatch) {
          size = smallBatch;
          next = start;
          continue;
        }
        failures += asked.length;
        if (abort.signal.aborted) {
          failures += valid.slice(next).filter(isSaved).length;
          break;
        }
        if (oneByOne && problem?.code === 'NOT_FOUND') missing++;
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
