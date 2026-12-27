import {
  localDay,
  sortPastSnapshots,
  sortSnapshots,
  summarySnapshot,
  temporalState,
  temporalStatesHold,
  type EventSnapshot,
} from './saved-event';

// The contract allows only Mexico City today; these rules must not depend on it.
const zones = [
  'America/Mexico_City',
  'Asia/Tokyo',
  'America/New_York',
  'Pacific/Kiritimati',
];
function randomly(seed: number) {
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  return {
    next,
    pick: <T>(list: T[]) => list[Math.floor(next() * list.length)]!,
  };
}
const start = Date.parse('2026-12-28T00:00:00Z');
const minute = 60_000;
function snapshots(count: number, seed: number): EventSnapshot[] {
  const { next, pick } = randomly(seed);
  // Few distinct moments, so that many events tie.
  const moment = () =>
    new Date(start + Math.floor(next() * 400) * 30 * minute).toISOString();
  return Array.from({ length: count }, (_, i) => {
    const timezone = pick(zones) as 'America/Mexico_City';
    const startsAt = moment();
    const id = `${pick(['a', 'B', 'demo:', 'z_', '-'])}${Math.floor(next() * 1e6)}-${i}`;
    const base = summarySnapshot(
      {
        id,
        areaId: 'coacalco',
        title: id,
        image: null,
        venue: null,
        neighborhood: null,
        category: null,
        schedule: pick([
          { kind: 'unannounced' as const },
          {
            kind: 'date-only' as const,
            date: startsAt.slice(0, 10),
            timezone,
          },
          { kind: 'exact' as const, startsAt, timezone },
          { kind: 'exact' as const, startsAt, timezone },
        ]),
        price: { kind: 'unknown' },
        status: 'scheduled',
        updatedAt: startsAt,
      },
      {
        id: 'coacalco',
        name: 'Coacalco',
        administrativeContext: 'Estado de México',
        kind: 'municipality',
        country: 'MX',
        timezone: pick(zones) as 'America/Mexico_City',
      },
      { isDemo: true, referenceDate: '2026-12-28', datasetVersion: 'test' },
      startsAt,
    );
    const details = {
      endsAt: next() < 0.5 ? moment() : null,
      address: null,
      description: null,
      externalUrl: null,
    };
    return next() < 0.5 ? { ...base, details, refreshedAt: startsAt } : base;
  });
}

// The order as first released, which builds every key again in each comparison.
const released = {
  clock: (instant: string, timeZone: string) =>
    new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .format(new Date(instant))
      .replace(' ', 'T'),
  upcoming(a: EventSnapshot, b: EventSnapshot) {
    const key = ({ event: { schedule } }: EventSnapshot) =>
      schedule.kind === 'unannounced'
        ? '9999'
        : schedule.kind === 'date-only'
          ? `${schedule.date}T00:00`
          : released.clock(schedule.startsAt, schedule.timezone);
    return key(a).localeCompare(key(b)) || a.event.id.localeCompare(b.event.id);
  },
  past(a: EventSnapshot, b: EventSnapshot) {
    const key = ({ event: { schedule }, details, area }: EventSnapshot) =>
      details?.endsAt
        ? released.clock(details.endsAt, area.timezone)
        : schedule.kind === 'date-only'
          ? `${schedule.date}~`
          : schedule.kind === 'exact'
            ? `${localDay(Date.parse(schedule.startsAt), schedule.timezone)}~`
            : '9999';
    return key(b).localeCompare(key(a)) || a.event.id.localeCompare(b.event.id);
  },
};
const ids = (list: EventSnapshot[]) => list.map(({ event }) => event.id);

test.each([1, 2, 3, 4, 5])(
  'generated events %i keep the released order',
  (seed) => {
    const events = snapshots(150, seed);
    expect(ids([...events].sort(sortSnapshots))).toEqual(
      ids([...events].sort(released.upcoming)),
    );
    expect(ids([...events].sort(sortPastSnapshots))).toEqual(
      ids([...events].sort(released.past)),
    );
  },
);

test('sorting and classifying build no formatter for each event', () => {
  const events = snapshots(300, 6);
  const built = jest.spyOn(Intl, 'DateTimeFormat');
  for (const order of [sortSnapshots, sortPastSnapshots])
    [...events].sort(order);
  events.forEach((event) => temporalState(event, start));
  // At most one for each of two patterns and four time zones.
  expect(built.mock.calls.length).toBeLessThanOrEqual(8);
  built.mockRestore();
});

test('states hold until exactly the instant at which one changes', () => {
  for (const seed of [7, 8, 9, 10, 11, 12]) {
    const events = snapshots(6, seed);
    const states = (now: number) =>
      events.map((event) => temporalState(event, now)).join();
    for (let hour = -48; hour < 260; hour += 7) {
      const now = start + hour * 60 * minute;
      const holds = temporalStatesHold(events, now);
      // Both directions: a phone's clock can also be set back.
      for (let step = -100; step <= 100; step++) {
        const other = now + step * 30 * minute;
        for (const instant of [other - 1, other])
          if (holds(instant) !== (states(instant) === states(now)))
            throw new Error(`${seed} ${now} ${instant}: ${states(now)}`);
      }
    }
  }
});
test('events without a date never end the hold', () => {
  const undated = snapshots(40, 13).filter(
    ({ event }) => event.schedule.kind === 'unannounced',
  );
  expect(undated.length).toBeGreaterThan(0);
  expect(temporalStatesHold(undated, start)(start + 1e12)).toBe(true);
});
