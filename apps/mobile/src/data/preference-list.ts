import type { PreferenceStorage } from './preference-sqlite';
import { t } from '../text';

export interface PreferenceListState<T> {
  items: T[];
  hydrating: boolean;
  error: string | null;
}

function readList(value: string | null): unknown[] {
  try {
    const stored: unknown = JSON.parse(value ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

/** A stored list, changed immediately in memory and written to disk in order. */
export function createPreferenceList<T>(
  storage: PreferenceStorage,
  {
    key,
    parse,
    saveError,
    restoreError,
  }: {
    key: string;
    // Stored data is external input: keeps what is usable of it.
    parse: (stored: unknown[]) => T[];
    saveError: string;
    restoreError: string;
  },
) {
  let state: PreferenceListState<T> = {
    items: [],
    hydrating: true,
    error: null,
  };
  let hydrated = false;
  let hydration: Promise<void> | undefined;
  // Changes made before the stored list loads are replayed on top of it.
  let early: ((items: T[]) => T[])[] = [];
  let revision = 0;
  let writes = Promise.resolve();
  const listeners = new Set<() => void>();
  function publish(next: PreferenceListState<T>) {
    state = next;
    listeners.forEach((listener) => listener());
  }
  function persist() {
    const intent = ++revision;
    const value = JSON.stringify(state.items);
    writes = writes.then(async () => {
      try {
        await storage.write(key, value);
        if (intent === revision) publish({ ...state, error: null });
      } catch {
        if (intent === revision) publish({ ...state, error: saveError });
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
        const stored = parse(readList(await storage.read(key)));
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
        publish({ ...state, hydrating: false, error: restoreError });
      } finally {
        hydration = undefined;
      }
    })();
    return hydration;
  }
  function retry() {
    if (!hydrated) void hydrate();
    else persist();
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
    change(next: (items: T[]) => T[]) {
      publish({ ...state, items: next(state.items) });
      if (hydrated) persist();
      else early.push(next);
    },
    // Tells a failed save apart from a failed load.
    restored: () => hydrated,
    retry,
    // What went wrong and its retry, for every screen that shows the list.
    problem: () =>
      state.error
        ? {
            message: state.error,
            label: hydrated ? t.common.retrySaving : t.common.retryLoading,
            onPress: retry,
          }
        : null,
    settled: () => writes,
  };
}
