import {
  searchCriteria,
  type Area,
  type DiscoveryContextResponse,
  type DiscoveryEventsResponse,
  type SearchEventsResponse,
} from '@mireqo/contracts';
import type { DiscoveryScope } from '../data/discovery-catalog';
import type { SearchScope } from '../data/search-catalog';
export const areas: Area[] = ['coacalco', 'tultitlan'].map((id) => ({
  id,
  name: id,
  administrativeContext: 'Estado de México',
  kind: 'municipality',
  country: 'MX',
  timezone: 'America/Mexico_City',
}));
export function context(
  areaId = 'coacalco',
  token = 'generation',
): DiscoveryContextResponse {
  return {
    area: areas.find((area) => area.id === areaId)!,
    context: {
      token,
      asOf: '2026-09-18T12:00:00.000Z',
      localDate: '2026-09-18',
      expiresAt: '2026-09-19T12:00:00.000Z',
    },
    demo: { isDemo: true, referenceDate: '2026-09-18', datasetVersion: 'v2' },
  };
}
export function page(
  scope: DiscoveryScope,
  id = 'one',
  nextCursor: string | null = null,
): DiscoveryEventsResponse {
  return {
    ...context(scope.areaId, scope.context),
    filters: {
      date: scope.date,
      category: scope.category ?? null,
      collection: scope.collection ?? null,
    },
    items: [
      {
        id,
        title: id,
        areaId: scope.areaId,
        image: null,
        venue: null,
        neighborhood: null,
        category: null,
        schedule: { kind: 'unannounced' },
        price: { kind: 'unknown' },
        status: 'scheduled',
        updatedAt: '2026-09-18T12:00:00Z',
      },
    ],
    nextCursor,
  };
}
export function searchPage(
  scope: SearchScope,
  ids: string[] = ['one'],
  nextCursor: string | null = null,
  total = ids.length,
): SearchEventsResponse {
  const base = page({
    areaId: scope.areaId,
    context: scope.context,
    date: 'default',
  });
  return {
    area: base.area,
    context: base.context,
    demo: base.demo,
    items: ids.map((id) => ({ ...base.items[0]!, id, title: id })),
    nextCursor,
    total,
    query: searchCriteria(scope.search),
  };
}
// A catalog of `total` events, paged the way the API pages them.
export function pagedSearch(total: number) {
  return async (scope: SearchScope, cursor: string | null, limit: number) => {
    const start = Number(cursor ?? 0);
    const end = Math.min(start + limit, total);
    return searchPage(
      scope,
      numbered(end).slice(start),
      end < total ? String(end) : null,
      total,
    );
  };
}
export const numbered = (count: number) =>
  Array.from({ length: count }, (_, index) => `event-${index + 1}`);
