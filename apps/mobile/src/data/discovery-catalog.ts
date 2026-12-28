import {
  parseDiscoveryContextResponse,
  parseDiscoveryEventsResponse,
} from '@mireqo/contracts';
import { request } from './catalog';
import type { DiscoveryScope as ScreenScope } from '../domain/discovery-filters';
// Previews of the general section and the collections; the rest uses search.
export type DiscoveryScope = Omit<ScreenScope, 'interests' | 'category'>;
export async function getDiscoveryContext(
  areaId: string,
  signal?: AbortSignal,
) {
  const result = parseDiscoveryContextResponse(
    await request(
      `/v1/discovery/context?areaId=${encodeURIComponent(areaId)}`,
      signal,
    ),
  );
  if (result.area.id !== areaId) throw new Error('Discovery area mismatch');
  return result;
}
export async function getDiscoveryEvents(
  scope: DiscoveryScope,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ ...scope, limit: '2' });
  const result = parseDiscoveryEventsResponse(
    await request(`/v1/discovery/events?${params}`, signal),
  );
  if (
    result.area.id !== scope.areaId ||
    result.context.token !== scope.context ||
    result.filters.date !== scope.date ||
    result.filters.collection !== (scope.collection ?? null)
  )
    throw new Error('Discovery context mismatch');
  return result;
}
export const discoveryKey = (scope: DiscoveryScope) =>
  [
    'discovery',
    scope.areaId,
    scope.context,
    scope.date,
    scope.collection ?? null,
  ] as const;
