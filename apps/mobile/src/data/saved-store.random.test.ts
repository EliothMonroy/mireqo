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

// Many random orders of taps, refreshes, failed writes, retries, restarts and
// clock changes, checked against rules that hold for every order. The seed is in
// the test name, so a failure repeats.
function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return (state >>> 8) % below;
  };
}
const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
  ctx.area,
  ctx.demo,
);
const minute = 60_000;
/** The event as the catalog has it in `version`, seen at `at`. */
function seen(
  id: string,
  version: number,
  at: number,
  complete: boolean,
): EventSnapshot {
  const taken = new Date(at).toISOString();
  return {
    ...base,
    event: {
      ...base.event,
      id,
      title: `v${version}`,
      venue: `Hall ${version >> 1}`,
      schedule: {
        kind: 'exact',
        startsAt: new Date(
          Date.parse('2026-10-01T20:00:00Z') + version * 86_400_000,
        )
          .toISOString()
          .replace('.000', ''),
        timezone: 'America/Mexico_City',
      },
    },
    capturedAt: taken,
    refreshedAt: complete ? taken : null,
    details: complete
      ? {
          endsAt: new Date(
            Date.parse('2026-10-01T22:00:00Z') + version * 86_400_000,
          )
            .toISOString()
            .replace('.000', ''),
          address: `Street ${version >> 1}`,
          description: 'Full details',
          externalUrl: null,
        }
      : null,
  };
}
const versionOf = (snapshot: EventSnapshot) =>
  Number(snapshot.event.title.slice(1));
/** Nothing of an earlier date or place is left in the details. */
function consistent(snapshot: EventSnapshot) {
  const { event, details } = snapshot;
  const version = versionOf(snapshot);
  const own = seen(event.id, version, 0, true);
  expect(event.schedule).toEqual(own.event.schedule);
  expect(event.venue).toBe(own.event.venue);
  if (details) {
    expect([own.details!.endsAt, null]).toContain(details.endsAt);
    expect([own.details!.address, null]).toContain(details.address);
    expect(details.description).toBe('Full details');
  }
}

const ids = ['a', 'b', 'c', 'constructor'];
const broken = {
  damaged: '{"event":',
  // As a later version could write it.
  newer: JSON.stringify({ ...seen('newer', 1, 0, true), seats: 12 }).replace(
    '"price"',
    '"cost"',
  ),
  swapped: JSON.stringify(seen('a', 1, 0, true)),
};

let now = 0;
beforeEach(() => {
  now = Date.parse('2026-09-18T12:00:00Z');
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => jest.restoreAllMocks());

async function run(seed: number, steady: boolean) {
  const pick = random(seed);
  const rows = new Map<string, string>(Object.entries(broken));
  let failing = false;
  const disk: SavedStorage = {
    initialize: async () => {},
    read: async () => [...rows].map(([id, snapshot]) => ({ id, snapshot })),
    write: async (changes: SavedChange[]) => {
      // The setting of the moment at which the write happens.
      await Promise.resolve();
      if (failing) throw new Error('full');
      for (const { id, value } of changes)
        if (value) rows.set(id, JSON.stringify(value));
        else rows.delete(id);
    },
  };
  let store = createSavedStore(disk);
  await store.hydrate();
  // What the person last chose; the newest version that the store was given.
  const wanted = new Map<string, boolean>();
  const newest = new Map<string, number>();
  const complete = new Set<string>();
  const replaced = new Set<string>();
  let version = 0;
  const old: { snapshot: EventSnapshot; revision: number }[] = [];

  const entries = () => store.getSnapshot().entries;
  function check() {
    const state = store.getSnapshot();
    for (const [id, snapshot] of Object.entries(state.entries)) {
      expect(snapshot.event.id).toBe(id);
      consistent(snapshot);
    }
    for (const [id, raw] of Object.entries(broken))
      if (!replaced.has(id)) {
        expect(rows.get(id)).toBe(raw);
        expect(state.unreadable).toContain(id);
        expect(state.entries[id]).toBeUndefined();
      }
  }
  /** With nothing under way, the screen shows what is stored. */
  function agrees() {
    const stored = Object.fromEntries(
      [...rows]
        .filter(([id]) => !Object.hasOwn(broken, id) || replaced.has(id))
        .map(([id, raw]) => [id, parseSnapshot(raw)]),
    );
    expect({ ...entries() }).toEqual(stored);
  }
  /** What the person chose is stored, once writing works. */
  async function recover() {
    failing = false;
    await store.settled();
    store.retry();
    await store.settled();
    expect(store.getSnapshot().error).toBeNull();
    agrees();
    for (const [id, saved] of wanted) expect(!!entries()[id]).toBe(saved);
  }

  for (let step = 0; step < 60; step++) {
    now += 1 + pick(5 * minute);
    if (pick(4) === 0) version++;
    const id = ids[pick(ids.length)]!;
    const action = pick(12);
    if (action < 4) {
      const existing = entries()[id];
      const fresh = seen(id, version, now, pick(3) === 0);
      store.toggle(existing && pick(2) ? existing : fresh);
      wanted.set(id, !existing);
      const after = entries()[id];
      expect(!!after).toBe(!existing);
      if (after) {
        if (fresh.details) complete.add(id);
        // Details that were known are still there.
        if (complete.has(id)) expect(after.details).not.toBeNull();
        if (steady) {
          expect(versionOf(after)).toBe(version);
          newest.set(id, version);
        }
      }
    } else if (action < 7) {
      const asked = ids.filter(() => pick(2));
      const before = { ...entries() };
      const answers = asked.map((other) => ({
        snapshot: seen(other, version, now, true),
        revision: store.revision(other),
      }));
      old.push(...answers);
      store.enrichAll(answers);
      // A refresh changes no choice.
      expect(Object.keys(entries()).sort()).toEqual(Object.keys(before).sort());
      for (const other of asked)
        if (entries()[other]?.details) complete.add(other);
    } else if (action === 7 && old.length) {
      // An answer that was asked for some time ago.
      const late = old[pick(old.length)]!;
      const { id: other } = late.snapshot.event;
      const before = entries()[other];
      const changed = store.revision(other) !== late.revision;
      store.enrich(late.snapshot, late.revision);
      if (!before) expect(entries()[other]).toBeUndefined();
      else if (changed) expect(entries()[other]).toBe(before);
    } else if (action === 8) failing = !failing;
    else if (action === 9) store.retry();
    else if (action === 10) {
      await store.settled();
      if (!steady && pick(2)) now += (pick(3) - 1) * 24 * 60 * minute;
    } else if (pick(3) === 0) {
      await recover();
      const before = { ...entries() };
      store = createSavedStore(disk);
      await store.hydrate();
      expect({ ...entries() }).toEqual(before);
      // What was removed is known no more; what is stored is.
      complete.clear();
      for (const [other, { details }] of Object.entries(before))
        if (details) complete.add(other);
      old.length = 0;
    } else if (pick(8) === 0) {
      const lost = Object.keys(broken).find((other) => !replaced.has(other));
      if (lost) {
        await recover();
        // Its row is still there, and counted, when saving it again fails.
        failing = true;
        store.toggle(seen(lost, version, now, false));
        await store.settled();
        check();
        agrees();
        failing = false;
        replaced.add(lost);
        store.toggle(seen(lost, version, now, false));
        await store.settled();
        wanted.set(lost, true);
      }
    }
    check();
    if (pick(3) === 0) {
      await store.settled();
      if (!store.getSnapshot().error) {
        agrees();
        for (const [other, saved] of wanted)
          expect(!!entries()[other]).toBe(saved);
      } else agrees();
    }
  }
  await recover();
  check();
}

test.each(Array.from({ length: 60 }, (_, index) => index + 1))(
  'saved events keep to the rules in random order %i',
  async (seed) => {
    await run(seed, true);
    await run(seed + 1000, false);
  },
);
