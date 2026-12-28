import type { Area, EventSummary, EventsResponse } from './catalog.ts';
import type { DiscoveryContext } from './discovery.ts';

// Shared by the tests of this package and left out of its build.
export const area: Area = {
  id: 'coacalco',
  name: 'Coacalco',
  administrativeContext: 'Estado de México',
  kind: 'municipality',
  country: 'MX',
  timezone: 'America/Mexico_City',
};
export const event: EventSummary = {
  id: 'a',
  title: 'Demo',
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
export const demo: EventsResponse['demo'] = {
  isDemo: true,
  referenceDate: '2026-09-18',
  datasetVersion: 'demo-v3:2026-09-18',
};
export const context: DiscoveryContext = {
  token: 'opaque',
  asOf: '2026-09-19T05:00:00.000Z',
  localDate: '2026-09-18',
};
