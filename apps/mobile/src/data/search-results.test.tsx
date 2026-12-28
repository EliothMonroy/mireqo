import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { numbered, pagedSearch, searchPage } from '../test/discovery-fixtures';
import { CatalogError } from './catalog';
import { getSearchEvents, searchKey, type SearchScope } from './search-catalog';
import { getFirstSearchEvents, useSearchList } from './search-results';

jest.mock('./search-catalog', () => ({
  ...jest.requireActual('./search-catalog'),
  getSearchEvents: jest.fn(),
}));
const search = jest.mocked(getSearchEvents);
const requests = () =>
  search.mock.calls.map(([scope, cursor, limit]) => [
    scope.context,
    cursor,
    limit,
  ]);
const scope: SearchScope = {
  areaId: 'coacalco',
  context: 'generation',
  search: {},
};

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  jest.useRealTimers();
});
beforeEach(() => {
  search.mockReset();
  search.mockImplementation(pagedSearch(100));
});

test('a large first page is combined from as many requests as it needs', async () => {
  const signal = new AbortController().signal;
  const result = await getFirstSearchEvents(scope, 68, signal);
  expect(result.items.map((event) => event.id)).toEqual(numbered(68));
  expect(result.nextCursor).toBe('68');
  expect(requests()).toEqual([
    ['generation', null, 30],
    ['generation', '30', 30],
    ['generation', '60', 8],
  ]);
  for (const call of search.mock.calls) expect(call[3]).toBe(signal);
});
test('a combined first page stops at the end of the list', async () => {
  search.mockImplementation(pagedSearch(33));
  const result = await getFirstSearchEvents(scope, 90);
  expect(result.items).toHaveLength(33);
  expect(result.nextCursor).toBeNull();
  expect(search).toHaveBeenCalledTimes(2);
});
test('a combined first page fails as a whole', async () => {
  const paged = pagedSearch(100);
  search.mockImplementation(async (value, cursor, limit) => {
    if (cursor) throw new CatalogError('UNAVAILABLE', 'Catalog down');
    return paged(value, cursor, limit);
  });
  await expect(getFirstSearchEvents(scope, 40)).rejects.toThrow('Catalog down');
});

function setup() {
  // The app's cache lifetime, so entries can be collected as they are there.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const counts: number[] = [];
  const hook = renderHook(
    ({ context, q }: { context: string; q?: string }) => {
      const result = useSearchList('coacalco', context, { q }, true);
      counts.push(result.items.length);
      return result;
    },
    {
      initialProps: { context: 'first' } as { context: string; q?: string },
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  cleanups.push(() => {
    hook.unmount();
    client.clear();
  });
  const list = () => hook.result.current;
  const ids = () => list().items.map((event) => event.id);
  const settles = (count: number) =>
    waitFor(() => {
      expect(list().isFetching).toBe(false);
      expect(list().stale).toBe(false);
      expect(ids()).toEqual(numbered(count));
    });
  const more = async (count: number) => {
    await act(async () => void (await list().fetchNextPage()));
    await settles(count);
  };
  const load = async (pages: number) => {
    await settles(6);
    for (let page = 2; page <= pages; page++) await more(page * 6);
    counts.length = 0;
    search.mockClear();
  };
  return { ...hook, client, counts, list, ids, settles, more, load };
}

test('a new context reloads every loaded event in one step and pages on', async () => {
  const hook = setup();
  await hook.load(3);
  hook.rerender({ context: 'second' });
  await hook.settles(18);
  expect(new Set(hook.counts)).toEqual(new Set([18]));
  expect(requests()).toEqual([['second', null, 18]]);
  await hook.more(24);
  expect(requests()).toEqual([
    ['second', null, 18],
    ['second', '18', 6],
  ]);
});
test('more events than one request allows reload completely', async () => {
  const hook = setup();
  await hook.load(7);
  hook.rerender({ context: 'second' });
  await hook.settles(42);
  expect(new Set(hook.counts)).toEqual(new Set([42]));
  await hook.more(48);
  expect(requests()).toEqual([
    ['second', null, 30],
    ['second', '30', 12],
    ['second', '42', 6],
  ]);
});
test('a new selection starts with 6 events', async () => {
  const hook = setup();
  await hook.load(3);
  hook.rerender({ context: 'second', q: 'jazz' });
  await hook.settles(6);
  expect(requests()).toEqual([['second', null, 6]]);
});
test('a refetch keeps the size, also after a combined first page', async () => {
  const hook = setup();
  await hook.load(2);
  await act(async () => void (await hook.list().refetch()));
  await hook.settles(12);
  hook.rerender({ context: 'second' });
  await hook.settles(12);
  await hook.more(18);
  search.mockClear();
  await act(async () => void (await hook.list().refetch()));
  await hook.settles(18);
  expect(requests()).toEqual([
    ['second', null, 12],
    ['second', '12', 6],
  ]);
});
test('a short list is asked for a whole page again', async () => {
  search.mockImplementation(pagedSearch(2));
  const hook = setup();
  await hook.settles(2);
  search.mockImplementation(pagedSearch(100));
  search.mockClear();
  hook.rerender({ context: 'second' });
  await hook.settles(6);
  expect(requests()).toEqual([['second', null, 6]]);
});
test('a failed reload keeps the rows, and a much later one restores them all', async () => {
  jest.useFakeTimers();
  const hook = setup();
  await hook.load(3);
  search.mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  hook.rerender({ context: 'second' });
  await waitFor(() => expect(hook.list().isError).toBe(true));
  expect(hook.ids()).toEqual(numbered(18));
  expect(hook.list().stale).toBe(true);
  await act(async () => jest.advanceTimersByTime(60 * 60_000));
  search.mockImplementation(pagedSearch(100));
  search.mockClear();
  hook.rerender({ context: 'third' });
  await hook.settles(18);
  expect(requests()).toEqual([['third', null, 18]]);
});
test('a superseded context is dropped once its replacement has loaded', async () => {
  const hook = setup();
  await hook.load(2);
  hook.rerender({ context: 'second' });
  await hook.settles(12);
  expect(
    hook.client
      .getQueryCache()
      .getAll()
      .map((query) => query.queryKey[1]),
  ).toEqual(['second']);
});
test('the most recently updated context sizes the next one', async () => {
  const hook = setup();
  await hook.settles(6);
  // Two other contexts stay cached, as when another screen still reads one.
  const seed = (context: string, count: number, updatedAt: number) =>
    hook.client.setQueryData(
      searchKey({ ...scope, context }),
      { pages: [searchPage(scope, numbered(count))], pageParams: [null] },
      { updatedAt },
    );
  const later = Date.now() + 60_000;
  seed('older', 12, later);
  seed('newer', 18, later + 1);
  search.mockClear();
  hook.rerender({ context: 'second' });
  await hook.settles(18);
  expect(requests()).toEqual([['second', null, 18]]);
});
