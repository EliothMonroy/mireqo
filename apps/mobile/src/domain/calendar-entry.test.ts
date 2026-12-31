import { calendarEntry } from './calendar-entry';
import { summarySnapshot, type EventSnapshot } from './saved-event';

const timezone = 'America/Mexico_City' as const;
const exactAt = (time: number) => ({
  kind: 'exact' as const,
  startsAt: new Date(time).toISOString(),
  timezone,
});
const eventWith = (changes: Partial<EventSnapshot['event']>) =>
  summarySnapshot(
    {
      id: 'one',
      areaId: 'coacalco',
      title: 'Concert',
      image: null,
      venue: null,
      neighborhood: null,
      category: null,
      schedule: { kind: 'unannounced' },
      price: { kind: 'unknown' },
      status: 'scheduled',
      updatedAt: '2027-01-01T12:00:00Z',
      ...changes,
    },
    {
      id: 'coacalco',
      name: 'Coacalco',
      administrativeContext: 'Estado de México',
      kind: 'municipality',
      country: 'MX',
      timezone,
    },
    { isDemo: true, referenceDate: '2027-01-01', datasetVersion: 'test' },
  );
const withDetails = (
  event: EventSnapshot,
  details: Partial<NonNullable<EventSnapshot['details']>>,
): EventSnapshot => ({
  ...event,
  details: {
    endsAt: null,
    description: null,
    address: null,
    externalUrl: null,
    ...details,
  },
});
const now = Date.parse('2027-01-04T18:00:00Z');
const start = Date.parse('2027-01-10T02:00:00Z');
const concert = eventWith({ schedule: exactAt(start) });
const demo = 'Mireqo demo event — imagined, not a real listing.';
const wholeDay = {
  kind: 'date-only' as const,
  date: '2027-01-09',
  timezone,
};

test('a known event is filled in completely', () => {
  const event = eventWith({
    venue: 'Casa de Cultura',
    schedule: exactAt(start),
  });
  const known = withDetails(event, {
    endsAt: '2027-01-10T04:30:00Z',
    address: 'Calle 1',
  });
  expect(calendarEntry(known, now, 'https://example.org/e/1')).toEqual({
    title: 'Demo · Concert',
    location: 'Casa de Cultura, Calle 1, Coacalco',
    notes: `${demo}\nhttps://example.org/e/1`,
    time: {
      startsAt: '2027-01-10T02:00:00.000Z',
      endsAt: '2027-01-10T04:30:00.000Z',
      timezone: 'America/Mexico_City',
    },
  });
});
test('the place names nothing twice', () => {
  const event = eventWith({ venue: 'Casa', schedule: exactAt(start) });
  const place = (address: string) =>
    calendarEntry(withDetails(event, { address }), now, null)!.location;
  expect(place('Calle 1, Casa, Coacalco')).toBe('Calle 1, Casa, Coacalco');
  expect(place('Calle 1, Coacalco')).toBe('Casa, Calle 1, Coacalco');
  expect(place('Casablanca 1, Coacalco')).toBe('Casa, Casablanca 1, Coacalco');
});
test('nothing unknown is invented', () => {
  expect(calendarEntry(concert, now, null)).toEqual({
    title: 'Demo · Concert',
    location: 'Coacalco',
    notes: `${demo}\nEnd time not provided`,
    time: {
      startsAt: '2027-01-10T02:00:00.000Z',
      endsAt: '2027-01-10T02:00:00.000Z',
      timezone: 'America/Mexico_City',
    },
  });
});
test('an event without a time takes its whole day', () => {
  expect(
    calendarEntry(eventWith({ schedule: wholeDay }), now, null),
  ).toMatchObject({
    notes: `${demo}\nTime to be announced`,
    time: { date: '2027-01-09' },
  });
});
test('a real event is not marked as a demo', () => {
  const real = { ...concert, demo: { ...concert.demo, isDemo: false } };
  expect(
    calendarEntry(real as unknown as typeof concert, now, null),
  ).toMatchObject({ title: 'Concert', notes: 'End time not provided' });
});
test('only an event that is still to come, at a known date, can be added', () => {
  const entry = (
    changes: Parameters<typeof eventWith>[0],
    endsAt: string | null = null,
  ) => {
    const event = eventWith({ schedule: exactAt(start), ...changes });
    return calendarEntry(withDetails(event, { endsAt }), now, null);
  };
  expect(entry({})).not.toBeNull();
  // Under way: it has started, and has not ended.
  expect(
    entry({ schedule: exactAt(now - 60_000) }, '2027-01-04T19:00:00Z'),
  ).not.toBeNull();
  expect(entry({ status: 'cancelled' })).toBeNull();
  expect(entry({ status: 'postponed' })).toBeNull();
  expect(entry({ schedule: { kind: 'unannounced' } })).toBeNull();
  expect(
    entry({ schedule: exactAt(now - 7_200_000) }, '2027-01-04T17:00:00Z'),
  ).toBeNull();
  expect(entry({ schedule: { ...wholeDay, date: '2027-01-03' } })).toBeNull();
});
