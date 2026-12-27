import type { EventSummary } from '@mireqo/contracts';
import { detailSnapshot, parseSnapshot, summarySnapshot } from './saved-event';

const area = {
  id: 'coacalco',
  name: 'Coacalco',
  administrativeContext: 'Estado de México',
  kind: 'municipality',
  country: 'MX',
  timezone: 'America/Mexico_City',
} as const;
const demo = {
  isDemo: true,
  referenceDate: '2026-09-18',
  datasetVersion: 'v3',
} as const;
const event: EventSummary = {
  id: 'one',
  title: 'One',
  areaId: 'coacalco',
  image: null,
  venue: null,
  neighborhood: null,
  category: null,
  schedule: { kind: 'unannounced' },
  price: { kind: 'unknown' },
  status: 'scheduled',
  updatedAt: '2026-09-18T12:00:00Z',
};
const summary = summarySnapshot(event, area, demo);
const detailed = detailSnapshot({
  event,
  area,
  demo,
  details: {
    endsAt: null,
    description: 'Full details',
    address: null,
    externalUrl: 'https://example.org/',
  },
});
afterEach(() => jest.restoreAllMocks());

// How often validation reads the title of a restored event.
function checks(snapshot: typeof summary) {
  let count = 0;
  const restored = { ...snapshot, event: { ...snapshot.event } };
  Object.defineProperty(restored.event, 'title', {
    enumerable: true,
    get: () => {
      count++;
      return 'Title';
    },
  });
  jest.spyOn(JSON, 'parse').mockReturnValueOnce(restored);
  parseSnapshot('stored');
  return count;
}

test('a detailed snapshot is checked once, like a summary', () => {
  expect(checks(detailed)).toBe(checks(summary));
});

test('details do not hide problems of the summary, area or freshness', () => {
  expect(parseSnapshot(JSON.stringify(detailed))).toEqual(detailed);
  for (const bad of [
    { event: { ...event, title: '' } },
    { event: { ...event, extra: 1 } },
    { event: { ...event, areaId: 'tultitlan' } },
    { event: { ...event, updatedAt: '2026-02-30T12:00:00Z' } },
    { event: { ...event, id: '../bad' } },
    { area: { ...area, timezone: 'Mars/Olympus' } },
    { area: undefined },
    { demo: { ...demo, referenceDate: '2026-13-01' } },
    { details: undefined },
    { details: { ...detailed.details, externalUrl: 'https://evil.test/' } },
    { details: { ...detailed.details, description: ' ' } },
    { capturedAt: 'yesterday' },
    { refreshedAt: null },
    { refreshedAt: 'yesterday' },
    { details: null },
  ])
    expect(() =>
      parseSnapshot(JSON.stringify({ ...detailed, ...bad })),
    ).toThrow();
});
