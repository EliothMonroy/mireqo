import { searchCriteria } from '@mireqo/contracts';
import { useInfiniteQuery } from '@tanstack/react-query';
import { CatalogError } from './catalog';
import { discoveryError } from './discovery-session';
import { useRetainedData } from './retained-data';
import {
  getSearchEvents,
  sameCriteria,
  searchIdentity,
  searchKey,
  type SearchRequest,
} from './search-catalog';

export function useSearchList(
  areaId: string,
  context: string | undefined,
  search: SearchRequest,
  active: boolean,
) {
  const scope = { areaId, context: context ?? '', search };
  const enabled = active && !!context;
  const query = useInfiniteQuery({
    queryKey: searchKey(scope),
    queryFn: ({ signal, pageParam }) =>
      getSearchEvents(scope, pageParam, 6, signal),
    enabled,
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => {
      const first = previous?.pages[0];
      return first &&
        first.area.id === areaId &&
        sameCriteria(first.query, searchCriteria(search))
        ? previous
        : undefined;
    },
  });
  const data = useRetainedData(query.data, searchIdentity(areaId, search));
  return {
    ...query,
    data,
    first: data?.pages[0],
    items: data?.pages.flatMap((page) => page.items) ?? [],
    stale: query.isPlaceholderData || (!query.data && !!data),
    message: discoveryError(query.error),
    restart:
      query.error instanceof CatalogError &&
      query.error.code === 'INVALID_REQUEST',
  };
}
