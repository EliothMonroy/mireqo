import type { PreferenceStorage } from './preference-sqlite';

export interface PreferenceListState<T> {
  items: T[];
  hydrating: boolean;
  error: string | null;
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
    // Stored data is external input.
    parse: (value: string | null) => T[];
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
        const stored = parse(await storage.read(key));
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
    retry() {
      if (!hydrated) void hydrate();
      else persist();
    },
    settled: () => writes,
  };
}
