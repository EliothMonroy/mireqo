import { useCallback, useState, useSyncExternalStore } from 'react';
import {
  searchCriteria,
  type DiscoveryCategory,
  type DiscoveryDate,
  type DiscoveryEventsResponse,
  type SearchEventsResponse,
} from '@mireqo/contracts';
import {
  notifyManager,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import {
  discoveryKey,
  getDiscoveryEvents,
  getDiscoveryContext,
  type DiscoveryScope,
} from './discovery-catalog';
import { discoveryError } from './discovery-session';
import { CatalogError } from './catalog';
import { useRetainedData } from './retained-data';
import {
  getSearchEvents,
  sameCriteria,
  searchIdentity,
  type SearchScope,
} from './search-catalog';
import { listFilters, listRequest } from '../domain/list-filters';
export function useDiscoveryPreview(scope: DiscoveryScope) {
  const query = useQuery({
    queryKey: discoveryKey(scope),
    queryFn: ({ signal }) => getDiscoveryEvents(scope, null, 2, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    placeholderData: (previous) =>
      previous && matchesScope(previous, scope) ? previous : undefined,
  });
  const data = useRetainedData(query.data, scopeIdentity(scope));
  return previewState(query, data);
}
// The first events of the recommendations list, asked for the same way. The key
// stays outside 'search', whose entries are paged lists.
export function useRecommendedPreview({
  areaId,
  context,
  date,
  interests,
}: {
  areaId: string;
  context: string;
  date: DiscoveryDate;
  interests: DiscoveryCategory[];
}) {
  const { fixed, initial } = listFilters({ date, interests });
  const search = listRequest(fixed, initial);
  const identity = searchIdentity(areaId, search);
  const query = useQuery({
    queryKey: recommendedKey(context, identity),
    queryFn: ({ signal }) =>
      getSearchEvents({ areaId, context, search }, null, 2, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    placeholderData: (previous) =>
      previous &&
      previous.area.id === areaId &&
      sameCriteria(previous.query, searchCriteria(search))
        ? previous
        : undefined,
  });
  return previewState(query, useRetainedData(query.data, identity));
}
const recommendedKey = (context: string, identity: string) =>
  ['recommended', context, identity] as const;
// The section of Discover that a full list belongs to, if it is loaded in the
// same snapshot and has more events than it shows. Both start with the same
// events: the API filters and orders them alike.
export function loadedSection(
  client: QueryClient,
  { areaId, context, search }: SearchScope,
) {
  const identity = searchIdentity(areaId, search);
  const page =
    client.getQueryData<SearchEventsResponse>(
      recommendedKey(context, identity),
    ) ??
    client
      .getQueriesData<DiscoveryEventsResponse>({
        queryKey: ['discovery', areaId, context],
      })
      .map(([, section]) => section)
      .find((section) => {
        if (!section) return false;
        const { date, category, collection } = section.filters;
        const { fixed, initial } = listFilters({
          date,
          category: category ?? undefined,
          collection: collection ?? undefined,
        });
        return searchIdentity(areaId, listRequest(fixed, initial)) === identity;
      });
  return page?.nextCursor ? page : undefined;
}
function previewState<T>(query: UseQueryResult<T>, data: T | undefined) {
  return {
    ...query,
    data,
    message: discoveryError(query.error),
    stale: query.isPlaceholderData || (!query.data && !!data),
    restart:
      query.error instanceof CatalogError &&
      query.error.code === 'INVALID_REQUEST',
  };
}
function scopeIdentity(scope: DiscoveryScope) {
  return JSON.stringify([
    scope.areaId,
    scope.date,
    scope.category,
    scope.collection,
  ]);
}
function matchesScope(page: DiscoveryEventsResponse, scope: DiscoveryScope) {
  return (
    page.area.id === scope.areaId &&
    page.filters.date === scope.date &&
    page.filters.category === (scope.category ?? null) &&
    page.filters.collection === (scope.collection ?? null)
  );
}

export function useDiscoveryRefresh(areaId: string) {
  const client = useQueryClient();
  const [failure, setFailure] = useState<{
    message: string | null;
    renewedAt: number;
  } | null>(null);
  const subscribe = useCallback(
    (listener: () => void) =>
      client.getQueryCache().subscribe(notifyManager.batchCalls(listener)),
    [client],
  );
  const lastRenewal = () =>
    client.getQueryState(['discovery-context', areaId])?.dataUpdatedAt ?? 0;
  const renewedAt = useSyncExternalStore(subscribe, lastRenewal);
  async function refresh() {
    setFailure(null);
    try {
      // Use the shared query so overlapping foreground/manual renewals are
      // deduplicated and cannot install an older response over a newer one.
      const next = await client.fetchQuery({
        queryKey: ['discovery-context', areaId],
        queryFn: ({ signal }) => getDiscoveryContext(areaId, signal),
        staleTime: 0,
      });
      return next;
    } catch (error) {
      setFailure({ message: discoveryError(error), renewedAt: lastRenewal() });
      return null;
    }
  }
  // A failure is over once any renewal succeeds, such as the one that follows
  // when the connection returns.
  return {
    error: failure?.renewedAt === renewedAt ? failure.message : null,
    refresh,
  };
}
