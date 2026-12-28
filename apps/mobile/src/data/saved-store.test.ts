import {
  createSavedStore,
  type SavedChange,
  type SavedStorage,
} from './saved-store';
import {
  parseSnapshot,
  summarySnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
const ctx = context();
const snapshot = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
  ctx.area,
  ctx.demo,
);
const rich: EventSnapshot = {
  ...snapshot,
  details: {
    endsAt: null,
    address: null,
    description: 'Full details',
    externalUrl: null,
  },
  refreshedAt: '2026-09-18T12:00:00Z',
};
function disk() {
  const rows = new Map<string, string>();
  return {
    rows,
    initialize: jest.fn(async () => {}),
    read: jest.fn(async () =>
      [...rows].map(([id, snapshot]) => ({ id, snapshot })),
    ),
    write: jest.fn(async (changes: SavedChange[]) => {
      for (const { id, value } of changes)
        if (value) rows.set(id, JSON.stringify(value));
        else rows.delete(id);
    }),
  } satisfies SavedStorage & { rows: Map<string, string> };
}
test('save/unsave/save synchronizes immediately and survives a restart with one entry', async () => {
  const d = disk();
  const s = createSavedStore(d);
  await s.hydrate();
  s.toggle(snapshot);
  s.toggle(snapshot);
  s.toggle(snapshot);
  expect(Object.keys(s.getSnapshot().entries)).toEqual([snapshot.event.id]);
  await s.settled();
  const restored = createSavedStore(d);
  await restored.hydrate();
  expect(restored.getSnapshot().entries[snapshot.event.id]).toEqual(snapshot);
});
test('failed old write never rolls back newer intent; last failure rolls back then retries', async () => {
  const d = disk();
  const s = createSavedStore(d);
  await s.hydrate();
  d.write.mockRejectedValueOnce(new Error('full'));
  s.toggle(snapshot);
  s.toggle(snapshot);
  s.toggle(snapshot);
  await s.settled();
  expect(s.getSnapshot().entries[snapshot.event.id]).toEqual(snapshot);
  d.write.mockRejectedValueOnce(new Error('full'));
  s.toggle(snapshot);
  expect(s.getSnapshot().entries[snapshot.event.id]).toBeUndefined();
  await s.settled();
  expect(s.getSnapshot().entries[snapshot.event.id]).toEqual(snapshot);
  expect(s.getSnapshot().error).toMatch('could not be stored');
  s.retry();
  await s.settled();
  expect(d.rows.size).toBe(0);
  expect(s.getSnapshot().error).toBeNull();
});
test('stale refresh cannot resurrect removed membership or overwrite a resave', async () => {
  const s = createSavedStore(disk());
  await s.hydrate();
  s.toggle(snapshot);
  const revision = s.revision(snapshot.event.id);
  s.toggle(snapshot);
  s.enrich(rich, revision);
  expect(s.getSnapshot().entries[snapshot.event.id]).toBeUndefined();
  s.toggle(snapshot);
  s.enrich(rich, revision);
  expect(s.getSnapshot().entries[snapshot.event.id]?.details).toBeNull();
  s.enrich(rich, s.revision(snapshot.event.id));
  expect(s.getSnapshot().entries[snapshot.event.id]).toEqual(rich);
  s.enrich(snapshot, s.revision(snapshot.event.id));
  expect(s.getSnapshot().entries[snapshot.event.id]).toEqual(rich);
  await s.settled();
});
test('hydration failure blocks writes and permits recovery', async () => {
  const d = disk();
  d.initialize.mockRejectedValueOnce(new Error('locked'));
  const s = createSavedStore(d);
  await s.hydrate();
  s.toggle(snapshot);
  expect(d.write).not.toHaveBeenCalled();
  expect(s.getSnapshot().ready).toBe(false);
  await s.hydrate();
  expect(s.getSnapshot().ready).toBe(true);
});
test('one unreadable row does not hide the others, stays on the phone and can be saved again', async () => {
  const d = disk();
  const other = named('other');
  d.rows.set('wrong', JSON.stringify(snapshot));
  d.rows.set('broken', '{"event":');
  d.rows.set('other', JSON.stringify(other));
  const s = createSavedStore(d);
  await s.hydrate();
  expect(s.getSnapshot()).toMatchObject({
    ready: true,
    unreadable: ['wrong', 'broken'],
    error: null,
  });
  expect({ ...s.getSnapshot().entries }).toEqual({ other });
  s.toggle(other);
  await s.settled();
  expect([...d.rows.keys()]).toEqual(['wrong', 'broken']);
  s.toggle(named('broken'));
  await s.settled();
  expect(s.getSnapshot().unreadable).toEqual(['wrong']);
  expect(JSON.parse(d.rows.get('broken')!)).toEqual(named('broken'));
});

test('a summary resave never downgrades richer last-known details or refresh time', async () => {
  const s = createSavedStore(disk());
  await s.hydrate();
  s.toggle(rich);
  await s.settled();
  s.toggle(snapshot);
  s.toggle(snapshot);
  await s.settled();
  expect(s.getSnapshot().entries[snapshot.event.id]).toEqual(rich);
});

test('valid catalog IDs cannot resolve inherited Object prototype entries', async () => {
  const s = createSavedStore(disk());
  expect(s.getSnapshot().entries['constructor']).toBeUndefined();
  await s.hydrate();
  expect(s.getSnapshot().entries['toString']).toBeUndefined();
  const unusual = {
    ...snapshot,
    event: { ...snapshot.event, id: 'constructor' },
  };
  s.toggle(unusual);
  expect(s.getSnapshot().entries['constructor']).toEqual(unusual);
  await s.settled();
  s.toggle(unusual);
  expect(s.getSnapshot().entries['constructor']).toBeUndefined();
  await s.settled();
});

const named = (id: string, refreshedAt?: string): EventSnapshot => ({
  ...(refreshedAt ? { ...rich, refreshedAt } : snapshot),
  event: { ...snapshot.event, id },
});
async function savedBatch(ids: string[]) {
  const d = disk();
  for (const id of ids) d.rows.set(id, JSON.stringify(named(id)));
  const s = createSavedStore(d);
  await s.hydrate();
  const publish = jest.fn();
  s.subscribe(publish);
  const enrich = (refreshedAt: string) =>
    s.enrichAll(
      ids.map((id) => ({
        snapshot: named(id, refreshedAt),
        revision: s.revision(id),
      })),
    );
  return { d, s, publish, enrich };
}
const [noon, later] = ['2026-09-18T12:00:00Z', '2026-09-18T13:00:00Z'];
test('a batch of details is one publication and one write, checked event by event', async () => {
  const { d, s, publish } = await savedBatch(['a', 'b', 'c', 'd']);
  const revision = s.revision('b');
  s.toggle(named('b'));
  s.enrich(named('c', later), s.revision('c'));
  await s.settled();
  publish.mockClear();
  d.write.mockClear();
  s.enrichAll([
    { snapshot: named('a', noon), revision: s.revision('a') },
    { snapshot: named('b', noon), revision },
    { snapshot: named('c', noon), revision: s.revision('c') },
    { snapshot: named('d'), revision: s.revision('d') },
    { snapshot: named('never-saved', noon), revision: 0 },
  ]);
  expect(publish).toHaveBeenCalledTimes(1);
  await s.settled();
  expect(publish).toHaveBeenCalledTimes(1);
  expect(d.write).toHaveBeenCalledTimes(1);
  expect(d.write.mock.calls[0]![0].map(({ id }) => id)).toEqual(['a']);
  const expected = {
    a: named('a', noon),
    c: named('c', later),
    d: named('d'),
  };
  expect({ ...s.getSnapshot().entries }).toEqual(expected);
  const restored = createSavedStore(d);
  await restored.hydrate();
  expect({ ...restored.getSnapshot().entries }).toEqual(expected);
  // Nothing accepted: nothing to tell or to write.
  publish.mockClear();
  s.enrichAll([{ snapshot: named('a', noon), revision: s.revision('a') }]);
  expect(publish).not.toHaveBeenCalled();
});
test('a failed batch write restores what is stored, except newer choices, and can be retried', async () => {
  const { d, s, publish, enrich } = await savedBatch(['a', 'b', 'c']);
  d.write.mockRejectedValueOnce(new Error('full'));
  enrich(noon);
  s.toggle(named('b'));
  publish.mockClear();
  await s.settled();
  expect({ ...s.getSnapshot().entries }).toEqual({
    a: named('a'),
    c: named('c'),
  });
  expect(s.getSnapshot().error).toMatch('could not be stored');
  expect([...d.rows.keys()].sort()).toEqual(['a', 'c']);
  s.retry();
  await s.settled();
  expect(s.getSnapshot().error).toBeNull();
  expect({ ...s.getSnapshot().entries }).toEqual({
    a: named('a', noon),
    c: named('c', noon),
  });
  expect(JSON.parse(d.rows.get('a')!)).toEqual(named('a', noon));
  expect(d.rows.has('b')).toBe(false);
});
test('a tap after a batch is written after it', async () => {
  const { d, s, enrich } = await savedBatch(['a', 'b']);
  let release = () => {};
  const write = d.write.getMockImplementation()!;
  d.write.mockImplementationOnce(async (changes) => {
    await new Promise<void>((done) => (release = done));
    await write(changes);
  });
  enrich(noon);
  s.toggle(named('a'));
  await Promise.resolve();
  release();
  await s.settled();
  expect([...d.rows.keys()]).toEqual(['b']);
  expect(Object.keys(s.getSnapshot().entries)).toEqual(['b']);
});

const dated = (
  date: string,
  venue: string | null = null,
  capturedAt = '2026-09-18T13:00:00Z',
): EventSnapshot => ({
  ...snapshot,
  capturedAt,
  event: {
    ...snapshot.event,
    venue,
    schedule: { kind: 'date-only', date, timezone: 'America/Mexico_City' },
  },
});
const known: EventSnapshot = {
  ...dated('2026-10-01', 'Old hall'),
  details: {
    endsAt: null,
    address: 'Old street 1',
    description: 'Full details',
    externalUrl: null,
  },
  refreshedAt: noon,
};
const resave = async (summary: EventSnapshot) => {
  const s = createSavedStore(disk());
  await s.hydrate();
  s.toggle(known);
  s.toggle(known);
  s.toggle(summary);
  await s.settled();
  return s.getSnapshot().entries[snapshot.event.id];
};
test('saving again from a newer list takes its date and place and keeps the details that still fit', async () => {
  const moved = dated('2026-10-08', 'Old hall');
  expect(await resave(moved)).toEqual({
    ...known,
    event: moved.event,
  });
  const elsewhere = dated('2026-10-01', 'New hall');
  expect(await resave(elsewhere)).toEqual({
    ...known,
    event: elsewhere.event,
    details: { ...known.details, address: null },
  });
  // A list loaded before the details were refreshed is the older one.
  expect(
    await resave(dated('2026-09-30', 'Old hall', '2026-09-18T11:00:00Z')),
  ).toEqual(known);
});
test('a known end does not outlive the date it belongs to', async () => {
  const at = (startsAt: string): EventSnapshot => ({
    ...known,
    capturedAt: later,
    event: {
      ...known.event,
      schedule: { kind: 'exact', startsAt, timezone: 'America/Mexico_City' },
    },
  });
  const full = at('2026-10-01T20:00:00Z');
  full.details = { ...known.details!, endsAt: '2026-10-01T22:00:00Z' };
  const s = createSavedStore(disk());
  await s.hydrate();
  s.toggle(full);
  s.toggle(full);
  s.toggle({
    ...at('2026-10-02T20:00:00Z'),
    details: null,
    refreshedAt: null,
  });
  await s.settled();
  const stored = s.getSnapshot().entries[snapshot.event.id]!;
  expect(stored.details).toEqual({ ...full.details, endsAt: null });
  // What was stored can be read back.
  expect(parseSnapshot(JSON.stringify(stored))).toEqual(stored);
});
test('a removal that could not be stored survives a details refresh and its retry', async () => {
  const { d, s, enrich } = await savedBatch(['a', 'b']);
  d.write.mockRejectedValueOnce(new Error('full'));
  s.toggle(named('a'));
  await s.settled();
  enrich(noon);
  await s.settled();
  expect(s.getSnapshot().entries['b']).toEqual(named('b', noon));
  expect(s.getSnapshot().error).toMatch('could not be stored');
  s.retry();
  await s.settled();
  expect(s.getSnapshot().error).toBeNull();
  expect([...d.rows.keys()]).toEqual(['b']);
});
test('details refreshed under a clock since set back give way to new ones', async () => {
  const future = named('a', new Date(Date.now() + 86_400_000).toISOString());
  const d = disk();
  d.rows.set('a', JSON.stringify(future));
  const s = createSavedStore(d);
  await s.hydrate();
  const fresh = named('a', new Date().toISOString());
  s.enrich(fresh, s.revision('a'));
  await s.settled();
  expect(s.getSnapshot().entries['a']).toEqual(fresh);
  // Also when it is saved again.
  s.toggle(fresh);
  s.toggle(fresh);
  await s.settled();
  expect(s.getSnapshot().entries['a']).toEqual(fresh);
});

test('an unreadable row stays counted until something readable is stored in its place', async () => {
  const d = disk();
  d.rows.set('a', '{"event":');
  const s = createSavedStore(d);
  await s.hydrate();
  d.write.mockRejectedValueOnce(new Error('full'));
  s.toggle(named('a'));
  expect(s.getSnapshot().entries['a']).toEqual(named('a'));
  await s.settled();
  expect(s.getSnapshot()).toMatchObject({ unreadable: ['a'], entries: {} });
  expect(d.rows.get('a')).toBe('{"event":');
  s.retry();
  await s.settled();
  expect(s.getSnapshot()).toMatchObject({ unreadable: [], error: null });
  expect({ ...s.getSnapshot().entries }).toEqual({ a: named('a') });
});
test('a failed save is stored with the details that arrived meanwhile', async () => {
  const d = disk();
  const s = createSavedStore(d);
  await s.hydrate();
  d.write.mockRejectedValueOnce(new Error('full'));
  s.toggle(named('a'));
  await s.settled();
  s.enrich(named('a', noon), s.revision('a'));
  // Details save nothing by themselves.
  expect({ ...s.getSnapshot().entries }).toEqual({});
  expect(d.write).toHaveBeenCalledTimes(1);
  s.retry();
  await s.settled();
  expect({ ...s.getSnapshot().entries }).toEqual({ a: named('a', noon) });
  expect(JSON.parse(d.rows.get('a')!)).toEqual(named('a', noon));
});
test('details seen before never bring an old date back into a saved copy', async () => {
  const s = createSavedStore(disk());
  await s.hydrate();
  s.toggle(known);
  s.toggle(known);
  const moved = dated('2026-10-08', 'Old hall', later);
  s.toggle(moved);
  s.toggle(moved);
  s.toggle({ ...known, capturedAt: noon });
  await s.settled();
  expect(s.getSnapshot().entries[snapshot.event.id]?.event).toEqual(
    moved.event,
  );
});
