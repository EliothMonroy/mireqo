import { isValidSearchText } from '@mireqo/contracts';
import {
  addRecentSearch,
  removeRecentSearch,
  MAX_RECENT_SEARCHES,
} from '../domain/search-filters';
import type { PreferenceStorage } from './preference-sqlite';

export interface RecentSearchState {
  items: string[];
  hydrating: boolean;
  error: string | null;
}
const KEY = 'recent-searches';

// Stored data is external input: keep what is usable and drop the rest.
export function parseRecentSearches(value: string | null): string[] {
  let stored: unknown;
  try {
    stored = JSON.parse(value ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) return [];
  return stored
    .filter(
      (item): item is string =>
        typeof item === 'string' && isValidSearchText(item.trim()),
    )
    .reduceRight<string[]>(addRecentSearch, [])
    .slice(0, MAX_RECENT_SEARCHES);
}

/** Recent searches, visible immediately and written to disk in order. */
export function createRecentSearches(storage: PreferenceStorage) {
  let state: RecentSearchState = { items: [], hydrating: true, error: null };
  let hydrated = false;
  let hydration: Promise<void> | undefined;
  // Changes made before stored history loads are replayed on top of it.
  let early: ((items: string[]) => string[])[] = [];
  let revision = 0;
  let writes = Promise.resolve();
  const listeners = new Set<() => void>();
  function publish(next: RecentSearchState) {
    state = next;
    listeners.forEach((listener) => listener());
  }
  function persist() {
    const intent = ++revision;
    const value = JSON.stringify(state.items);
    writes = writes.then(async () => {
      try {
        await storage.write(KEY, value);
        if (intent === revision) publish({ ...state, error: null });
      } catch {
        if (intent === revision)
          publish({
            ...state,
            error:
              'Your recent searches could not be saved for next time. Retry saving.',
          });
      }
    });
  }
  async function hydrate() {
    if (hydrated) return;
    if (hydration) return hydration;
    publish({ ...state, hydrating: true, error: null });
    hydration = (async () => {
      try {
        await storage.initialize();
        const stored = parseRecentSearches(await storage.read(KEY));
        const changes = early;
        early = [];
        hydrated = true;
        publish({
          items: changes.reduce((items, change) => change(items), stored),
          hydrating: false,
          error: null,
        });
        if (changes.length) persist();
      } catch {
        publish({
          ...state,
          hydrating: false,
          error:
            'Your recent searches could not be restored. You can still search.',
        });
      } finally {
        hydration = undefined;
      }
    })();
    return hydration;
  }
  function change(next: (items: string[]) => string[]) {
    publish({ ...state, items: next(state.items) });
    if (hydrated) persist();
    else early.push(next);
  }
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hydrate,
    add: (text: string) => change((items) => addRecentSearch(items, text)),
    remove: (text: string) =>
      change((items) => removeRecentSearch(items, text)),
    clear: () => change(() => []),
    retry() {
      if (!hydrated) void hydrate();
      else persist();
    },
    settled: () => writes,
  };
}
export type RecentSearches = ReturnType<typeof createRecentSearches>;
