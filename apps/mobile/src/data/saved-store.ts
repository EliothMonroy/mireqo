import { parseSnapshot, type EventSnapshot } from '../domain/saved-event';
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
  error: string | null;
};
// About half a frame, so that the UI can draw and answer taps between slices.
const restoreSlice = 8;
const nextTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
export function createSavedStore(storage: SavedStorage) {
  // Catalog IDs are data, including strings that match Object.prototype keys.
  const emptyEntries = () =>
    Object.create(null) as Record<string, EventSnapshot>;
  let state: SavedState = {
    ready: false,
    entries: emptyEntries(),
    error: null,
  };
  const listeners = new Set<() => void>();
  const revisions = new Map<string, number>();
  const confirmed = new Map<string, EventSnapshot>();
  // Membership removal must not downgrade known details if the user saves again.
  const known = new Map<string, EventSnapshot>();
  const remember = (snapshot: EventSnapshot) => {
    const previous = known.get(snapshot.event.id);
    const best =
      previous?.details &&
      (!snapshot.details || previous.refreshedAt! > snapshot.refreshedAt!)
        ? previous
        : snapshot;
    known.set(snapshot.event.id, best);
    return best;
  };
  const failed = new Map<string, EventSnapshot | null>();
  // Details that arrive before the saved events are known wait for them.
  const early = new Map<string, EventSnapshot>();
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
        const latest = current();
        if (!latest.length) return;
        for (const { id } of latest) failed.delete(id);
        const error = failed.size
          ? 'Some saved changes could not be stored. Retry saving.'
          : null;
        // The entries were published when the change was made.
        if (error !== state.error) publish({ ...state, error });
      } catch {
        const latest = current();
        if (!latest.length) return;
        for (const { id, value } of latest) failed.set(id, value);
        publish({
          ...state,
          entries: replace(
            latest.map(({ id }) => ({ id, value: confirmed.get(id) ?? null })),
          ),
          error: 'Your saved change could not be stored. Retry saving.',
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
          let sliceStart = performance.now();
          for (const row of rows) {
            if (performance.now() - sliceStart >= restoreSlice) {
              await nextTurn();
              sliceStart = performance.now();
            }
            const snapshot = parseSnapshot(row.snapshot);
            if (snapshot.event.id !== row.id)
              throw new Error('Identity mismatch');
            entries[row.id] = remember(snapshot);
          }
          confirmed.clear();
          Object.entries(entries).forEach(([id, s]) => confirmed.set(id, s));
          publish({ ready: true, entries, error: null });
          const arrived = [...early];
          early.clear();
          arrived.forEach(([id, s]) => store.enrich(s, store.revision(id)));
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
      if (!state.ready) {
        const id = snapshot.event.id;
        const waiting = early.get(id)?.refreshedAt;
        if (snapshot.details && !(waiting && waiting >= snapshot.refreshedAt!))
          early.set(id, snapshot);
        return;
      }
      store.enrichAll([{ snapshot, revision }]);
    },
    /** Adds details to events that are still saved and unchanged since `revision`. */
    enrichAll(details: { snapshot: EventSnapshot; revision: number }[]) {
      const changes = details
        .filter(({ snapshot, revision }) => {
          const { id } = snapshot.event;
          const current = state.entries[id];
          return (
            current &&
            store.revision(id) === revision &&
            snapshot.details &&
            !(
              current.refreshedAt &&
              snapshot.refreshedAt! <= current.refreshedAt
            )
          );
        })
        .map(({ snapshot }) => {
          const { id } = snapshot.event;
          remember(snapshot);
          return { id, value: snapshot, version: advance(id) };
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
