import { useRef } from 'react';
import { searchCriteria, type SearchEventsResponse } from '@mireqo/contracts';
import {
  onlineManager,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { CatalogError } from './catalog';
import { discoveryError } from './discovery-session';
import { loadedSection } from './discovery-results';
import { useRetainedData } from './retained-data';
import {
  getSearchEvents,
  sameCriteria,
  searchIdentity,
  searchKey,
  type SearchRequest,
  type SearchScope,
} from './search-catalog';

const PAGE = 6;
// The most events the API returns for one request.
const MAX_LIMIT = 30;
// Every card is taller than its image; a changed footer is not.
const MIN_CARD_HEIGHT = 200;

// Events of a Discover section can stand in for the first page. Their `total` is
// usually unknown.
type ListPage = Omit<SearchEventsResponse, 'total'> & {
  total: number | null;
  fromSection?: true;
};

// The first `count` events as one page, in as many requests as the API needs.
export async function getFirstSearchEvents(
  scope: SearchScope,
  count: number,
  signal?: AbortSignal,
) {
  let page = await getSearchEvents(
    scope,
    null,
    Math.min(count, MAX_LIMIT),
    signal,
  );
  const items = [...page.items];
  for (
    let left = count - MAX_LIMIT;
    left > 0 && page.nextCursor;
    left -= MAX_LIMIT
  ) {
    page = await getSearchEvents(
      scope,
      page.nextCursor,
      Math.min(left, MAX_LIMIT),
      signal,
    );
    items.push(...page.items);
  }
  return { ...page, items };
}

// A new browsing context loads as many events as the same selection had loaded,
// so renewing it never shortens a list. The cache answers for every screen that
// shares the selection.
async function loadFirstPage(
  client: QueryClient,
  scope: SearchScope,
  signal: AbortSignal,
) {
  type Pages = InfiniteData<SearchEventsResponse>;
  const key = searchKey(scope);
  const identity = key[2];
  const current = client.getQueryData<Pages>(key);
  const latest = client
    .getQueryCache()
    .findAll({
      queryKey: ['search'],
      predicate: (query) =>
        query.queryKey[2] === identity && query.state.data !== undefined,
    })
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)[0];
  const loaded = current
    ? current.pages[0]?.items.length
    : (latest?.state.data as Pages | undefined)?.pages.flatMap(
        (page) => page.items,
      ).length;
  const page = await getFirstSearchEvents(
    scope,
    Math.max(PAGE, loaded ?? 0),
    signal,
  );
  // Only the newest context is needed to size the next one.
  client.removeQueries({
    queryKey: ['search'],
    type: 'inactive',
    predicate: (query) =>
      query.queryKey[2] === identity && query.queryKey[1] !== scope.context,
  });
  return page;
}

export function useSearchList(
  areaId: string,
  context: string | undefined,
  search: SearchRequest,
  active: boolean,
  // Start with the events that the Discover section of this list shows.
  fromSection = false,
) {
  const scope = { areaId, context: context ?? '', search };
  const enabled = active && !!context;
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: searchKey(scope),
    queryFn: ({ signal, pageParam }): Promise<ListPage> =>
      pageParam === null
        ? loadFirstPage(client, scope, signal)
        : getSearchEvents(scope, pageParam, PAGE, signal),
    enabled,
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: Infinity,
    // A reload that keeps failing must still know how much was loaded.
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => {
      const first = previous?.pages[0];
      const query = searchCriteria(search);
      if (first && first.area.id === areaId && sameCriteria(first.query, query))
        return previous;
      const section = fromSection ? loadedSection(client, scope) : undefined;
      return (
        section && {
          pages: [
            { total: null, ...section, query, fromSection: true as const },
          ],
          pageParams: [null],
        }
      );
    },
  });
  const data = useRetainedData(query.data, searchIdentity(areaId, search));
  const first = data?.pages[0];
  // Only the events of the Discover section, until the list has loaded.
  const partial = !!first?.fromSection;
  function loadMore() {
    // A tap and a scroll in the same frame must not ask for the page twice.
    if (query.isFetching) return;
    // Without a page of its own, the list still needs its first one.
    if (partial) void query.refetch({ cancelRefetch: false });
    else void query.fetchNextPage({ cancelRefetch: false });
  }
  // For a reader who comes near the end. It uses the current state, because a
  // scroll can arrive before the screen shows the latest one. After a failure
  // only the reader asks again, and a list being renewed is about to change.
  // `content` is the size of the list that the scroll was measured against.
  const asked = useRef({ key: '', count: 0, width: 0, height: 0 });
  function loadAhead(content: { width: number; height: number }) {
    const state = client.getQueryState<InfiniteData<SearchEventsResponse>>(
      searchKey(scope),
    );
    if (
      enabled &&
      state?.status === 'success' &&
      state.fetchStatus === 'idle' &&
      state.data?.pages.at(-1)?.nextCursor &&
      onlineManager.isOnline() &&
      !client.isFetching({ queryKey: ['discovery-context', areaId] })
    ) {
      const last = asked.current;
      const key = JSON.stringify(searchKey(scope));
      const count = state.data.pages.flatMap((page) => page.items).length;
      // The page asked for has arrived, but its rows are not laid out yet: the
      // scroll still has the old end. Any other size, taller or shorter, is new.
      if (
        last.key === key &&
        count > last.count &&
        content.width === last.width &&
        Math.abs(content.height - last.height) < MIN_CARD_HEIGHT
      )
        return;
      asked.current = { key, count, ...content };
      loadMore();
    }
  }
  return {
    ...query,
    loadMore,
    loadAhead,
    data,
    first,
    items: data?.pages.flatMap((page) => page.items) ?? [],
    // Of the rows shown, also while they are updated.
    hasNextPage: !!data?.pages.at(-1)?.nextCursor,
    // Of an older snapshot.
    stale: !!first && first.context.token !== scope.context,
    partial,
    message: discoveryError(query.error),
    restart:
      query.error instanceof CatalogError &&
      query.error.code === 'INVALID_REQUEST',
  };
}
