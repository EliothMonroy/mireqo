import { useCallback, useState, useSyncExternalStore } from 'react';
import type {
  DiscoveryCategory,
  DiscoveryContextResponse,
  DiscoveryDate,
} from '@mireqo/contracts';
import { notifyManager, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  discoveryKey,
  getDiscoveryEvents,
  getDiscoveryContext,
  type DiscoveryScope,
} from './discovery-catalog';
import { discoveryError } from './discovery-session';
import { useRetainedData, useRetainedQuery } from './retained-data';
import { getSearchEvents, searchIdentity } from './search-catalog';
import { listFilters, listRequest } from '../domain/list-filters';
export function useDiscoveryPreview(scope: DiscoveryScope) {
  const query = useQuery({
    queryKey: discoveryKey(scope),
    queryFn: ({ signal }) => getDiscoveryEvents(scope, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const { areaId, date, collection } = scope;
  return useRetainedQuery(query, JSON.stringify([areaId, date, collection]));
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
    queryKey: ['recommended', context, identity],
    queryFn: ({ signal }) =>
      getSearchEvents({ areaId, context, search }, null, 2, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  return useRetainedQuery(query, identity);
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
  const cached = useSyncExternalStore(subscribe, () =>
    client.getQueryData<DiscoveryContextResponse>([
      'discovery-context',
      areaId,
    ]),
  );
  async function refresh() {
    setFailure(null);
    try {
      // Use the shared query so overlapping foreground/manual renewals are
      // deduplicated and cannot install an older response over a newer one.
      await client.fetchQuery({
        queryKey: ['discovery-context', areaId],
        queryFn: ({ signal }) => getDiscoveryContext(areaId, signal),
        staleTime: 0,
      });
    } catch (error) {
      setFailure({ message: discoveryError(error), renewedAt: lastRenewal() });
    }
  }
  // A failure is over once any renewal succeeds, such as the one that follows
  // when the connection returns.
  return {
    // Choosing the area again removes the entry until its new context loads.
    context: useRetainedData(cached, areaId)?.context,
    error: failure?.renewedAt === renewedAt ? failure.message : null,
    refresh,
  };
}
