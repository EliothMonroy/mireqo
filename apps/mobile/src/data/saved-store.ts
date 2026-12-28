import {
  freshness,
  newestEventSnapshot,
  parseSnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
export type SavedChange = { id: string; value: EventSnapshot | null };
export interface SavedStorage {
  initialize(): Promise<void>;
  read(): Promise<{ id: string; snapshot: string }[]>;
  /** Stores all the changes or none of them. */
  write(changes: SavedChange[]): Promise<void>;
}
export type SavedState = {
  ready: boolean;
  entries: Readonly<Record<string, EventSnapshot>>;
  /**
   * IDs of stored events that could not be read. They stay on the phone, and in
   * this list until a write has replaced them, also while they are in `entries`.
   */
  unreadable: readonly string[];
  error: string | null;
};
// Also shown when newer details, which nobody asked for, could not be stored.
const storeError = 'Some saved information could not be stored. Retry saving.';
export function createSavedStore(storage: SavedStorage) {
  // Catalog IDs are data, including strings that match Object.prototype keys.
  const emptyEntries = () =>
    Object.create(null) as Record<string, EventSnapshot>;
  let state: SavedState = {
    ready: false,
    entries: emptyEntries(),
    unreadable: [],
    error: null,
  };
  const listeners = new Set<() => void>();
  const revisions = new Map<string, number>();
  const confirmed = new Map<string, EventSnapshot>();
  // Membership removal must not downgrade known details if the user saves again.
  const known = new Map<string, EventSnapshot>();
  const remember = (snapshot: EventSnapshot) => {
    const { event, capturedAt, refreshedAt } = snapshot;
    // What comes in is never from the future: the API's clock can be ahead.
    const now = Math.max(
      Date.now(),
      Date.parse(capturedAt),
      Date.parse(refreshedAt ?? capturedAt),
    );
    const best = newestEventSnapshot(
      event.id,
      [snapshot, known.get(event.id)],
      now,
    )!;
    known.set(event.id, best);
    return best;
  };
  const failed = new Map<string, EventSnapshot | null>();
  let chain = Promise.resolve();
  let hydration: Promise<void> | undefined;
  const publish = (next: SavedState) => {
    state = next;
    listeners.forEach((fn) => fn());
  };
  const replace = (changes: SavedChange[]) => {
    const entries = Object.assign(emptyEntries(), state.entries);
    for (const { id, value } of changes)
      if (value) entries[id] = value;
      else delete entries[id];
    return entries;
  };
  // Marks the start of a newer intent for this event.
  const advance = (id: string) => {
    const version = store.revision(id) + 1;
    revisions.set(id, version);
    return version;
  };
  function enqueue(changes: (SavedChange & { version: number })[]) {
    const current = () =>
      changes.filter(({ id, version }) => revisions.get(id) === version);
    chain = chain.then(async () => {
      try {
        await storage.write(changes);
        for (const { id, value } of changes)
          if (value) confirmed.set(id, value);
          else confirmed.delete(id);
        for (const { id } of current()) failed.delete(id);
        const unreadable = state.unreadable.filter(
          (id) => !changes.some((change) => change.id === id),
        );
        const error = failed.size ? storeError : null;
        // The entries were published when the change was made.
        if (
          error !== state.error ||
          unreadable.length < state.unreadable.length
        )
          publish({ ...state, unreadable, error });
      } catch {
        const latest = current();
        if (!latest.length) return;
        for (const { id, value } of latest) failed.set(id, value);
        publish({
          ...state,
          entries: replace(
            latest.map(({ id }) => ({ id, value: confirmed.get(id) ?? null })),
          ),
          error: storeError,
        });
      }
    });
  }
  const store = {
    getSnapshot: () => state,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    hydrate() {
      if (hydration) return hydration;
      hydration = (async () => {
        try {
          await storage.initialize();
          const rows = await storage.read();
          const entries = emptyEntries();
          const unreadable: string[] = [];
          for (const row of rows)
            try {
              const snapshot = parseSnapshot(row.snapshot);
              if (snapshot.event.id !== row.id)
                throw new Error('Identity mismatch');
              entries[row.id] = remember(snapshot);
            } catch {
              // It must not hide the others. A later version may read it.
              unreadable.push(row.id);
            }
          confirmed.clear();
          Object.entries(entries).forEach(([id, s]) => confirmed.set(id, s));
          publish({ ready: true, entries, unreadable, error: null });
        } catch {
          publish({
            ...state,
            ready: false,
            error: 'Saved events could not be restored. Retry loading.',
          });
        } finally {
          hydration = undefined;
        }
      })();
      return hydration;
    },
    toggle(snapshot: EventSnapshot) {
      if (!state.ready) return;
      const id = snapshot.event.id;
      const value = state.entries[id] ? null : remember(snapshot);
      const version = advance(id);
      failed.delete(id);
      publish({
        ...state,
        entries: replace([{ id, value }]),
        error: failed.size ? state.error : null,
      });
      enqueue([{ id, value, version }]);
    },
    revision: (id: string) => revisions.get(id) ?? 0,
    enrich(snapshot: EventSnapshot, revision: number) {
      store.enrichAll([{ snapshot, revision }]);
    },
    /** Adds details to events that are still saved and unchanged since `revision`. */
    enrichAll(details: { snapshot: EventSnapshot; revision: number }[]) {
      const now = Date.now();
      for (const { snapshot, revision } of details) {
        const { id } = snapshot.event;
        // A save that could not be stored waits for its retry, which then
        // stores these details too.
        if (
          failed.get(id) &&
          !state.entries[id] &&
          store.revision(id) === revision
        )
          failed.set(id, remember(snapshot));
      }
      const changes = details
        .filter(({ snapshot, revision }) => {
          const { id } = snapshot.event;
          const current = state.entries[id];
          return (
            current &&
            store.revision(id) === revision &&
            // A removal that could not be stored still waits for its retry.
            failed.get(id) !== null &&
            snapshot.details &&
            (!current.details ||
              Date.parse(snapshot.refreshedAt!) >
                freshness(current.refreshedAt, now))
          );
        })
        .map(({ snapshot }) => {
          const { id } = snapshot.event;
          return { id, value: remember(snapshot), version: advance(id) };
        });
      if (!changes.length) return;
      publish({ ...state, entries: replace(changes) });
      enqueue(changes);
    },
    retry() {
      if (!state.ready) {
        void store.hydrate();
        return;
      }
      for (const [id, value] of failed) {
        const version = advance(id);
        publish({ ...state, entries: replace([{ id, value }]) });
        enqueue([{ id, value, version }]);
      }
    },
    settled: () => chain,
  };
  return store;
}
export type SavedStore = ReturnType<typeof createSavedStore>;
