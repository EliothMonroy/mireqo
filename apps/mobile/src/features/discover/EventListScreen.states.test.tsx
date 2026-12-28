import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { FlatList, Modal, RefreshControl } from 'react-native';
import type { SearchEventsResponse } from '@mireqo/contracts';
import { CatalogError } from '../../data/catalog';
import {
  getDiscoveryContext,
  type DiscoveryScope,
} from '../../data/discovery-catalog';
import { useDiscoverySession } from '../../data/discovery-session';
import { SavedContext } from '../../data/saved-context';
import { createSavedStore } from '../../data/saved-store';
import { getSearchEvents, type SearchScope } from '../../data/search-catalog';
import { useSearchList } from '../../data/search-results';
import {
  areas,
  context,
  numbered,
  pagedSearch,
  searchPage,
} from '../../test/discovery-fixtures';
import { scrollList } from '../../test/scroll-list';
import { EventListScreen } from './EventListScreen';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../data/search-catalog', () => ({
  ...jest.requireActual('../../data/search-catalog'),
  getSearchEvents: jest.fn(),
}));
jest.mock('../../data/discovery-catalog', () => ({
  ...jest.requireActual('../../data/discovery-catalog'),
  getDiscoveryContext: jest.fn(),
}));
jest.mock('../../data/discovery-session', () => ({
  ...jest.requireActual('../../data/discovery-session'),
  useDiscoverySession: jest.fn(),
}));

const search = jest.mocked(getSearchEvents);
const lastSearch = () => search.mock.calls.at(-1)![0];
const session = (token = 'generation', localDate = '2026-09-18') => {
  const value = context('coacalco', token);
  value.context.localDate = localDate;
  jest.mocked(useDiscoverySession).mockReturnValue({
    context: value,
    areas,
  } as ReturnType<typeof useDiscoverySession>);
  return value;
};
// A label that names the request, so a row shown under other filters is visible.
const label = (scope: SearchScope) =>
  [
    scope.search.date,
    scope.search.category?.join('+') || 'all',
    scope.search.price,
    scope.search.time,
  ].join('/');
const answer = (scope: SearchScope, cursor: string | null = null) =>
  searchPage(
    scope,
    [`${label(scope)}#${cursor ? 2 : 1}`],
    cursor ? null : 'n',
    2,
  );

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  onlineManager.setOnline(true);
});
beforeEach(() => {
  session();
  search.mockReset();
  search.mockImplementation(async (scope, cursor) => answer(scope, cursor));
  jest.mocked(getDiscoveryContext).mockReset();
});

function newClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  cleanups.push(() => client.clear());
  return client;
}
async function setup(
  initial: Partial<DiscoveryScope> = {},
  client = newClient(),
  storage: Partial<Parameters<typeof createSavedStore>[0]> = {},
) {
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
    ...storage,
  });
  await saved.hydrate();
  // A second reader mounts in the same tree: a separate render() would make the
  // testing library ignore presses on this one.
  let extra: ReactNode = null;
  const tree = () => (
    <QueryClientProvider client={client}>
      {extra}
      <SavedContext.Provider value={saved}>
        <EventListScreen
          initialScope={{
            areaId: 'coacalco',
            context: 'generation',
            date: 'default',
            ...initial,
          }}
          onBack={() => {}}
        />
      </SavedContext.Provider>
    </QueryClientProvider>
  );
  const view = render(tree());
  cleanups.unshift(() => view.unmount());
  const press = (name: string) =>
    fireEvent.press(view.getByRole('button', { name }));
  const open = () =>
    fireEvent.press(view.getByRole('button', { name: /^Filters( \(\d+\))?$/ }));
  const apply = (...choices: string[]) => {
    open();
    choices.forEach(press);
    press('Apply filters');
  };
  const shows = (content: string | RegExp) => !!view.queryByText(content);
  const appears = (content: string | RegExp) =>
    waitFor(() => expect(shows(content)).toBe(true));
  const chips = () =>
    view
      .queryAllByRole('button', { name: /^Remove filter: / })
      .map((node) => node.props.accessibilityLabel as string);
  // Every event row on screen, identified by the request that produced it.
  const rows = () =>
    view
      .queryAllByRole('button', { name: /^Open / })
      .map((node) => String(node.props.accessibilityLabel).slice(5));
  return {
    view,
    client,
    press,
    open,
    apply,
    shows,
    appears,
    chips,
    rows,
    rerender: () => view.rerender(tree()),
    add: (node: ReactNode) => {
      extra = node;
      view.rerender(tree());
    },
  };
}

// ---- Every scope -----------------------------------------------------------

const dates = ['default', 'today', 'tomorrow', 'weekend', 'week'] as const;
const dateNames = {
  today: 'Today',
  tomorrow: 'Tomorrow',
  weekend: 'This Weekend',
  week: 'This Week',
};
type Fixed = { date?: string; category?: string[]; price?: string };
const scopes: [string, Partial<DiscoveryScope>, Fixed][] = [];
for (const date of dates) {
  scopes.push([`all/${date}`, { date }, {}]);
  for (const category of ['music', 'market', 'art', 'outdoors'] as const)
    scopes.push([
      `${category}/${date}`,
      { date, category },
      { category: [category] },
    ]);
  scopes.push([
    `collection-free/${date}`,
    { date, collection: 'free' },
    { price: 'free' },
  ]);
  scopes.push([
    `collection-music/${date}`,
    { date, collection: 'music' },
    { category: ['music'] },
  ]);
}
scopes.push(['today', { collection: 'today' }, { date: 'today' }]);
scopes.push(['weekend', { collection: 'weekend' }, { date: 'weekend' }]);

test.each(scopes)(
  '%s: fixed conditions survive every action',
  async (_, initial, fixed) => {
    const date = initial.date ?? 'default';
    const screen = await setup(initial);
    await screen.appears('2 events');
    const startingChip =
      !fixed.date && date !== 'default'
        ? [`Remove filter: ${dateNames[date]}`]
        : [];
    // Returning to cached filters sends nothing, so what the rows must be is
    // derived from the chips on screen plus the fixed condition.
    const expected = () => {
      const names = screen.chips().map((chip) => chip.slice(15));
      const has = (name: string) => names.includes(name);
      const dateChip = (
        [
          ['Today', 'today'],
          ['Tomorrow', 'tomorrow'],
          ['This Weekend', 'weekend'],
          ['This Week', 'week'],
          ['Next Week', 'next-week'],
        ] as const
      ).find(([name]) => has(name))?.[1];
      const chosen = [
        ['Music', 'music'],
        ['Market', 'market'],
        ['Art', 'art'],
        ['Outdoors', 'outdoors'],
      ]
        .filter(([name]) => has(name!))
        .map(([, id]) => id);
      return [
        fixed.date ?? dateChip ?? 'any',
        fixed.category?.join('+') ?? (chosen.join('+') || 'all'),
        fixed.price ?? (has('Paid') ? 'paid' : has('Free') ? 'free' : 'any'),
        has('Night')
          ? 'night'
          : has('Morning')
            ? 'morning'
            : has('Evening')
              ? 'evening'
              : 'any',
      ].join('/');
    };
    const holds = () => {
      for (const [scope] of search.mock.calls)
        expect(scope.search).toMatchObject(fixed);
    };
    const settle = async () => {
      await screen.appears('2 events');
      holds();
      expect(screen.rows()).toEqual([`${expected()}#1`]);
    };
    expect(screen.chips()).toEqual(startingChip);
    await settle();

    // A dismissed sheet, by button and by the system back or swipe.
    const before = search.mock.calls.length;
    screen.open();
    screen.press('Time: Night');
    screen.press('Close filters without applying');
    screen.open();
    screen.press('Time: Night');
    act(() => screen.view.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(search).toHaveBeenCalledTimes(before);
    expect(screen.chips()).toEqual(startingChip);

    // Every free section chosen, then removed chip by chip.
    const choices = ['Time: Night'];
    if (!fixed.date) choices.push('Date: Next Week');
    if (!fixed.category) choices.push('Category: Art', 'Category: Market');
    if (!fixed.price) choices.push('Price: Paid');
    screen.apply(...choices);
    await settle();
    const fixedNames = [
      ...(fixed.date ? ['Today', 'This Weekend'] : []),
      ...(fixed.category ? ['Music', 'Art', 'Market', 'Outdoors'] : []),
      ...(fixed.price ? ['Free', 'Paid'] : []),
    ].map((name) => `Remove filter: ${name}`);
    expect(screen.chips().filter((chip) => fixedNames.includes(chip))).toEqual(
      [],
    );
    expect(screen.chips()).toHaveLength(choices.length);
    for (const chip of screen.chips()) {
      screen.press(chip);
      await settle();
    }
    expect(screen.chips()).toEqual([]);

    // Reset.
    screen.apply('Time: Morning');
    await settle();
    screen.open();
    screen.press('Reset');
    screen.press('Apply filters');
    await settle();
    expect(screen.chips()).toEqual([]);

    // Context renewal, then Clear filters from the empty state.
    search.mockImplementation(async (scope) =>
      scope.search.time === 'evening' ? searchPage(scope, []) : answer(scope),
    );
    screen.apply('Time: Evening');
    await screen.appears('No events match these filters.');
    holds();
    session('renewed');
    screen.rerender();
    await waitFor(() => expect(lastSearch().context).toBe('renewed'));
    await screen.appears('No events match these filters.');
    holds();
    screen.press('Clear filters');
    await settle();
    expect(screen.chips()).toEqual([]);
  },
);

// ---- Fast sequences --------------------------------------------------------

function manual() {
  const pending: {
    scope: SearchScope;
    cursor: string | null;
    resolve: (page?: SearchEventsResponse) => Promise<void>;
    reject: (error: Error) => Promise<void>;
  }[] = [];
  search.mockImplementation(
    (scope, cursor) =>
      new Promise((resolve, reject) => {
        pending.push({
          scope,
          cursor,
          resolve: async (page) => {
            await act(async () => resolve(page ?? answer(scope, cursor)));
            await settled();
          },
          reject: async (error) => {
            await act(async () => reject(error));
            await settled();
          },
        });
      }),
  );
  return pending;
}
const first = async (pending: ReturnType<typeof manual>) => {
  await waitFor(() => expect(pending).toHaveLength(1));
  await pending[0]!.resolve();
  // Query notifications are delivered on a timer.
  await settled();
};
const settled = async () => {
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
};

test('a filter applied while the next page loads never takes that page', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  screen.press('Load more events');
  await waitFor(() => expect(pending).toHaveLength(2));
  screen.apply('Price: Free');
  await waitFor(() => expect(pending).toHaveLength(3));
  expect(screen.rows()).toEqual([]);
  await pending[1]!.resolve();
  await settled();
  expect(screen.rows()).toEqual([]);
  expect(screen.shows(/\d+ events?$/)).toBe(false);
  expect(screen.view.queryByLabelText('Loading more events')).toBe(null);
  await pending[2]!.resolve();
  expect(screen.rows()).toEqual(['any/all/free/any#1']);
  // Leaving the filter cancelled that page; the list returns without it and
  // can ask for it again.
  screen.press('Remove filter: Free');
  await settled();
  expect(screen.rows()).toEqual(['any/all/any/any#1']);
  expect(
    screen.view.getByRole('button', { name: 'Load more events' }),
  ).toBeTruthy();
});

test('a next page that fails after the filter changed leaves no trace', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  screen.press('Load more events');
  await waitFor(() => expect(pending).toHaveLength(2));
  screen.apply('Price: Free');
  await waitFor(() => expect(pending).toHaveLength(3));
  await pending[1]!.reject(
    new CatalogError('UNAVAILABLE', 'Network interrupted'),
  );
  await pending[2]!.resolve();
  expect(screen.shows(/Network interrupted/)).toBe(false);
  expect(screen.rows()).toEqual(['any/all/free/any#1']);
});

test('two quick filters answered out of order show only the last one', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  screen.apply('Price: Free');
  screen.apply('Time: Night');
  await waitFor(() => expect(pending).toHaveLength(3));
  await pending[2]!.resolve(searchPage(pending[2]!.scope, ['newest'], null, 7));
  await pending[1]!.resolve(searchPage(pending[1]!.scope, ['older'], null, 3));
  await settled();
  expect(screen.rows()).toEqual(['newest']);
  expect(screen.shows('7 events')).toBe(true);
  expect(screen.shows('3 events')).toBe(false);
  expect(screen.chips()).toEqual([
    'Remove filter: Free',
    'Remove filter: Night',
  ]);
});

test('a chip removed while loading shows the remaining filter only', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  screen.apply('Price: Free', 'Time: Night');
  await waitFor(() => expect(pending).toHaveLength(2));
  screen.press('Remove filter: Free');
  await waitFor(() => expect(pending).toHaveLength(3));
  await pending[1]!.resolve();
  await settled();
  expect(screen.rows()).toEqual([]);
  expect(screen.view.getByRole('progressbar')).toBeTruthy();
  await pending[2]!.resolve();
  expect(screen.rows()).toEqual(['any/all/any/night#1']);
});

test('a filter applied while a refresh is in flight is requested in the new context', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  let renew!: (value: ReturnType<typeof context>) => void;
  jest.mocked(getDiscoveryContext).mockImplementation(
    () =>
      new Promise((resolve) => {
        renew = resolve;
      }),
  );
  screen.press('Refresh events');
  await waitFor(() => expect(getDiscoveryContext).toHaveBeenCalled());
  screen.apply('Price: Free');
  await waitFor(() => expect(pending).toHaveLength(2));
  await act(async () => renew(context('coacalco', 'renewed')));
  await waitFor(() => expect(pending).toHaveLength(3));
  expect(pending[2]!.scope.context).toBe('renewed');
  expect(pending[2]!.scope.search.price).toBe('free');
  await pending[1]!.resolve();
  await settled();
  // The old generation's answer is not installed over the new one.
  expect(screen.rows()).toEqual([]);
  await pending[2]!.resolve();
  expect(screen.rows()).toEqual(['any/all/free/any#1']);
});

test('switching filters during a renewal shows only rows of the shown filter', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  session('renewed');
  screen.rerender();
  await waitFor(() => expect(pending).toHaveLength(2));
  expect(screen.shows(/Updating results/)).toBe(true);
  expect(screen.rows()).toEqual(['any/all/any/any#1']);
  screen.apply('Price: Free');
  await settled();
  expect(screen.rows()).toEqual([]);
  expect(screen.shows(/Updating results/)).toBe(false);
  screen.press('Remove filter: Free');
  await settled();
  expect(screen.rows().every((row) => row.startsWith('any/all/any'))).toBe(
    true,
  );
});

// ---- Renewal ---------------------------------------------------------------

test('a rejected context with filters offers Restart list and keeps them', async () => {
  const screen = await setup({ category: 'art' });
  await screen.appears('2 events');
  search.mockRejectedValueOnce(
    new CatalogError('INVALID_REQUEST', 'Context rejected'),
  );
  screen.apply('Price: Paid');
  await screen.appears('Context rejected');
  expect(screen.rows()).toEqual([]);
  expect(screen.shows(/No events match/)).toBe(false);
  expect(screen.chips()).toEqual(['Remove filter: Paid']);
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValue(context('coacalco', 'renewed'));
  screen.press('Restart list');
  await screen.appears('2 events');
  expect(lastSearch().context).toBe('renewed');
  expect(lastSearch().search).toMatchObject({
    category: ['art'],
    price: 'paid',
  });
});

const passed = 'The date you chose has passed, so it was removed.';

test('local midnight removes a custom date that has passed, says so and keeps the other filters', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  screen.apply(
    'Date: Custom date',
    'Friday, September 18, 2026',
    'Price: Free',
  );
  await screen.appears('2 events');
  expect(screen.shows(passed)).toBe(false);
  session('midnight', '2026-09-19');
  screen.rerender();
  await waitFor(() => expect(lastSearch().context).toBe('midnight'));
  expect(lastSearch().search).toMatchObject({ date: 'any', price: 'free' });
  expect(lastSearch().search).not.toHaveProperty('from');
  expect(screen.chips()).toEqual(['Remove filter: Free']);
  expect(screen.view.getByRole('button', { name: 'Filters (1)' })).toBeTruthy();
  expect(screen.shows(passed)).toBe(true);
  screen.open();
  expect(
    screen.view.getByRole('button', { name: 'Date: Any date' }).props
      .accessibilityState,
  ).toMatchObject({ selected: true });
  screen.press('Close filters without applying');
  expect(screen.shows(passed)).toBe(true);
  screen.press('Remove filter: Free');
  expect(screen.shows(passed)).toBe(false);
  expect(screen.chips()).toEqual([]);
});

test('a partly passed range keeps its remaining days, without a notice', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  screen.apply(
    'Date: Custom date',
    'Friday, September 18, 2026',
    'Sunday, September 20, 2026',
  );
  await screen.appears('2 events');
  session('midnight', '2026-09-19');
  screen.rerender();
  await waitFor(() => expect(lastSearch().context).toBe('midnight'));
  expect(lastSearch().search).toMatchObject({
    date: 'custom',
    from: '2026-09-19',
    to: '2026-09-20',
  });
  expect(screen.chips()).toEqual(['Remove filter: Sep 19 – Sep 20']);
  expect(screen.shows(passed)).toBe(false);
});

test('a removed date stays removed while the session is on another area or has no context', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  screen.apply('Date: Custom date', 'Friday, September 18, 2026');
  await screen.appears('2 events');
  expect(screen.shows('All events')).toBe(true);
  session('midnight', '2026-09-19');
  screen.rerender();
  await waitFor(() => expect(lastSearch().context).toBe('midnight'));
  expect(screen.shows('All upcoming events')).toBe(true);
  for (const other of [context('tultitlan', 'elsewhere'), undefined]) {
    jest.mocked(useDiscoverySession).mockReturnValue({
      context: other,
      areas,
    } as ReturnType<typeof useDiscoverySession>);
    screen.rerender();
    await settled();
    expect(screen.chips()).toEqual([]);
    expect(screen.shows(passed)).toBe(true);
    expect(screen.shows('All upcoming events')).toBe(true);
    expect(screen.shows(/Browsing date 19 /)).toBe(false);
    expect(screen.shows(/Browsing date .*19/)).toBe(true);
    expect(lastSearch().search).toMatchObject({ date: 'any' });
  }
});

test('a list refreshed while the session is on another area uses the new day', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  screen.apply('Date: Custom date', 'Friday, September 18, 2026');
  await screen.appears('2 events');
  jest.mocked(useDiscoverySession).mockReturnValue({
    context: context('tultitlan', 'elsewhere'),
    areas,
  } as ReturnType<typeof useDiscoverySession>);
  screen.rerender();
  const next = context('coacalco', 'renewed');
  next.context.localDate = '2026-09-19';
  jest.mocked(getDiscoveryContext).mockResolvedValue(next);
  search.mockClear();
  screen.press('Refresh events');
  await waitFor(() => expect(lastSearch().context).toBe('renewed'));
  await settled();
  expect(search.mock.calls.map(([scope]) => scope.search.date)).toEqual([
    'any',
  ]);
  expect(screen.chips()).toEqual([]);
  expect(screen.shows(passed)).toBe(true);
  expect(screen.shows(/Browsing date .*19/)).toBe(true);
});

// ---- Pull spinner ----------------------------------------------------------

test('the list shows the spinner for a pull only', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  const control = () => screen.view.UNSAFE_getByType(RefreshControl).props;
  search.mockImplementation(() => new Promise(() => {}));
  session('renewed');
  screen.rerender();
  expect(screen.shows(/Updating results/)).toBe(true);
  expect(control().refreshing).toBe(false);

  let finish!: (value: ReturnType<typeof context>) => void;
  let fail!: (error: Error) => void;
  jest.mocked(getDiscoveryContext).mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        finish = resolve;
        fail = reject;
      }),
  );
  screen.press('Refresh events');
  await settled();
  expect(control().refreshing).toBe(false);
  await act(async () => finish(context('coacalco', 'renewed')));
  await settled();

  for (const end of [
    () => finish(context('coacalco', 'pulled')),
    () => fail(new CatalogError('UNAVAILABLE', 'Catalog down')),
  ]) {
    act(() => control().onRefresh());
    await settled();
    expect(control().refreshing).toBe(true);
    await act(async () => end());
    await settled();
    expect(control().refreshing).toBe(false);
  }
});

// ---- Empty, error, offline, placeholders -----------------------------------

test('an error under a filter shows no rows, total or empty message and recovers', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  search.mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'Catalog down'));
  screen.apply('Price: Free');
  await screen.appears('Catalog down');
  expect(screen.rows()).toEqual([]);
  expect(screen.shows(/\d+ events?$/)).toBe(false);
  expect(screen.shows(/No events match/)).toBe(false);
  expect(screen.chips()).toEqual(['Remove filter: Free']);
  screen.press('Try again');
  await screen.appears('2 events');
  expect(screen.rows()).toEqual(['any/all/free/any#1']);
});

test('offline, a new filter shows placeholders and the notice until the connection returns', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  act(() => onlineManager.setOnline(false));
  screen.apply('Price: Free');
  expect(screen.rows()).toEqual([]);
  expect(screen.shows(/You’re offline/)).toBe(true);
  expect(screen.view.getByRole('progressbar')).toBeTruthy();
  expect(screen.shows(/No events match/)).toBe(false);
  // Cached unfiltered rows come back without a connection.
  screen.press('Remove filter: Free');
  expect(screen.rows()).toEqual(['any/all/any/any#1']);
  screen.apply('Price: Free');
  await act(async () => onlineManager.setOnline(true));
  await screen.appears('2 events');
  expect(screen.rows()).toEqual(['any/all/free/any#1']);
});

test('one result is counted in the singular', async () => {
  search.mockImplementation(async (scope) => searchPage(scope, ['only']));
  const screen = await setup();
  await screen.appears('1 event');
});

test('a renewed context keeps every loaded page of the list', async () => {
  search.mockImplementation(pagedSearch(40));
  const screen = await setup();
  const ids = () =>
    (screen.view.UNSAFE_getByType(FlatList).props.data as { id: string }[]).map(
      (event) => event.id,
    );
  await screen.appears('40 events');
  screen.press('Load more events');
  await waitFor(() => expect(ids()).toEqual(numbered(12)));
  session('renewed');
  screen.rerender();
  expect(ids()).toEqual(numbered(12));
  await waitFor(() => expect(screen.shows(/Updating results/)).toBe(false));
  expect(lastSearch().context).toBe('renewed');
  expect(ids()).toEqual(numbered(12));
});

// ---- Pages shared with Search ----------------------------------------------

// The request the Search tab makes for filters and no query.
const searchSide = {
  date: 'any',
  category: [],
  price: 'free',
  time: 'any',
} as const;
function probe() {
  let value!: ReturnType<typeof useSearchList>;
  function Probe() {
    value = useSearchList(
      'coacalco',
      'generation',
      { ...searchSide, category: [] },
      true,
    );
    return null;
  }
  return { element: <Probe />, value: () => value };
}
function searchTab(client: QueryClient) {
  const tab = probe();
  const view = render(
    <QueryClientProvider client={client}>{tab.element}</QueryClientProvider>,
  );
  cleanups.unshift(() => view.unmount());
  return tab.value;
}

test('a list opens on pages Search loaded, from the first event, and Search gets the list’s', async () => {
  const client = newClient();
  const tab = searchTab(client);
  await waitFor(() => expect(tab().items).toHaveLength(1));
  await act(async () => void (await tab().fetchNextPage()));
  const calls = search.mock.calls.length;
  const screen = await setup({ collection: 'free' }, client);
  expect(screen.rows()).toEqual(['any/all/free/any#1', 'any/all/free/any#2']);
  expect(search).toHaveBeenCalledTimes(calls);

  const other = newClient();
  const list = await setup({ collection: 'free' }, other);
  await list.appears('2 events');
  list.press('Load more events');
  await list.appears('You’ve explored this selection.');
  const second = searchTab(other);
  expect(second().items.map((event) => event.id)).toEqual([
    'any/all/free/any#1',
    'any/all/free/any#2',
  ]);
});

test.each(['Search first', 'list first'])(
  'a failed next page is recoverable from a shared list: %s',
  async (order) => {
    const client = newClient();
    let fail = true;
    search.mockImplementation(async (scope, cursor) => {
      if (cursor && fail)
        throw new CatalogError('UNAVAILABLE', 'Network interrupted');
      return answer(scope, cursor);
    });
    let tab: ReturnType<typeof searchTab>;
    let screen: Awaited<ReturnType<typeof setup>>;
    if (order === 'Search first') {
      tab = searchTab(client);
      await waitFor(() => expect(tab().items).toHaveLength(1));
      await act(async () => void (await tab().fetchNextPage()));
      await waitFor(() => expect(tab().isFetchNextPageError).toBe(true));
      fail = false;
      screen = await setup({ collection: 'free' }, client);
    } else {
      screen = await setup({ collection: 'free' }, client);
      await screen.appears('2 events');
      screen.press('Load more events');
      await screen.appears('Network interrupted');
      fail = false;
      const second = probe();
      screen.add(second.element);
      tab = second.value;
    }
    // Mounting the second reader reloads the errored pages from the first one.
    await settled();
    await settled();
    expect(screen.rows()[0]).toBe('any/all/free/any#1');
    expect(screen.shows(/Network interrupted/)).toBe(false);
    if (screen.rows().length === 1) screen.press('Load more events');
    await screen.appears('You’ve explored this selection.');
    expect(screen.rows()).toEqual(['any/all/free/any#1', 'any/all/free/any#2']);
    expect(tab().items).toHaveLength(2);
  },
);
// ---- Position --------------------------------------------------------------

test('nothing above or below the rows changes height during a reload once the header is out of view', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  const list = () => screen.view.UNSAFE_getByType(FlatList).props;
  const scrollTo = (y: number) => scrollList(screen.view, { offset: y });
  act(() =>
    screen.view
      .UNSAFE_getByProps({
        onLayout: list().ListHeaderComponent.props.onLayout,
      })
      .props.onLayout({ nativeEvent: { layout: { height: 300 } } }),
  );
  const more = () =>
    screen.view.getByRole('button', { name: 'Load more events' }).props
      .accessibilityState;
  scrollTo(301);
  search.mockImplementation(() => new Promise(() => {}));
  session('renewed');
  screen.rerender();
  await settled();
  expect(screen.shows(/Updating results/)).toBe(false);
  expect(more()).toMatchObject({ disabled: true });
  scrollTo(300);
  expect(screen.shows(/Updating results/)).toBe(true);
  // Leaving the header behind does not take the notice away.
  scrollTo(301);
  search.mockImplementation(async (scope) => answer(scope));
  session('renewed again');
  screen.rerender();
  await waitFor(() => expect(more()).toMatchObject({ disabled: false }));
  expect(screen.shows(/Updating results/)).toBe(true);
  scrollTo(0);
  expect(screen.shows(/Updating results/)).toBe(false);
});

test('an empty list shows its error even when no scroll event says the header is back', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  scrollList(screen.view, { offset: 900 });
  search.mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  screen.apply('Price: Free');
  await screen.appears('Catalog down');
  expect(screen.rows()).toEqual([]);
  expect(screen.view.getByRole('button', { name: 'Try again' })).toBeTruthy();
});

// ---- Loading ahead ---------------------------------------------------------

const near = (screen: Awaited<ReturnType<typeof setup>>, left = 1600) =>
  scrollList(screen.view, { left });
// Every row of the list, also those not rendered yet.
const loaded = (screen: Awaited<ReturnType<typeof setup>>) =>
  screen.view
    .UNSAFE_getByType(FlatList)
    .props.data.map((event: { id: string }) => event.id);

test('the next page loads two screens before the end, and never without scrolling', async () => {
  search.mockImplementation(pagedSearch(20));
  const screen = await setup();
  await screen.appears('event-6');
  // At the top of a list whose end is already within two screens.
  scrollList(screen.view, { offset: 0 }, 1500);
  // The bounce of a pull.
  scrollList(screen.view, { offset: -80 }, 1500);
  near(screen, 1601);
  await settled();
  expect(search).toHaveBeenCalledTimes(1);
  near(screen);
  expect(search).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(12)));
  expect(
    screen.view.getByRole('button', { name: 'Load more events' }),
  ).toBeTruthy();
});

test('every page is asked for once, also when a scroll and a tap come together, and the end stops it', async () => {
  search.mockImplementation(pagedSearch(20));
  const screen = await setup();
  await screen.appears('event-6');
  for (let round = 0; round < 6; round++) {
    act(() => {
      near(screen);
      near(screen, 900);
      screen.press('Load more events');
      near(screen, 0);
    });
    await settled();
    if (!screen.view.queryByRole('button', { name: 'Load more events' })) break;
  }
  near(screen, 0);
  await settled();
  expect(search.mock.calls.map((call) => call[1])).toEqual([
    null,
    '6',
    '12',
    '18',
  ]);
  expect(loaded(screen)).toEqual(numbered(20));
  expect(screen.shows('You’ve explored this selection.')).toBe(true);
});

test('a failed next page is asked for again only by its button', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  await act(async () => {
    void pending[1]!.reject(
      new CatalogError('UNAVAILABLE', 'Network interrupted'),
    );
    await Promise.resolve();
    // The failure may not be on screen yet.
    near(screen, 100);
  });
  await waitFor(() =>
    expect(
      screen.view.getByRole('button', { name: 'Retry loading more' }),
    ).toBeTruthy(),
  );
  near(screen, 3000);
  near(screen, 0);
  await settled();
  expect(pending).toHaveLength(2);
  screen.press('Retry loading more');
  await waitFor(() => expect(pending).toHaveLength(3));
  await pending[2]!.resolve();
  expect(screen.rows()).toHaveLength(2);
});

test('nothing loads ahead while offline; the next scroll after reconnecting does', async () => {
  search.mockImplementation(pagedSearch(20));
  const screen = await setup();
  await screen.appears('event-6');
  act(() => onlineManager.setOnline(false));
  near(screen);
  near(screen, 0);
  await settled();
  expect(search).toHaveBeenCalledTimes(1);
  expect(
    screen.view.getByRole('button', { name: 'Load more events' }),
  ).toBeTruthy();
  act(() => onlineManager.setOnline(true));
  await settled();
  expect(search).toHaveBeenCalledTimes(1);
  near(screen, 0);
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(12)));
  expect(search).toHaveBeenCalledTimes(2);
});

test('nothing loads ahead while the list is renewed or stale', async () => {
  search.mockImplementation(pagedSearch(20));
  let finish!: (value: ReturnType<typeof context>) => void;
  jest.mocked(getDiscoveryContext).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const screen = await setup();
  await screen.appears('event-6');
  screen.press('Refresh events');
  await waitFor(() => expect(getDiscoveryContext).toHaveBeenCalled());
  near(screen);
  await settled();
  expect(search).toHaveBeenCalledTimes(1);
  const pending = manual();
  await act(async () => finish(context('coacalco', 'renewed')));
  await waitFor(() => expect(pending).toHaveLength(1));
  expect(
    screen.view.getByRole('button', { name: 'Load more events' }).props
      .accessibilityState,
  ).toEqual({ disabled: true });
  near(screen);
  await settled();
  expect(pending).toHaveLength(1);
  await pending[0]!.resolve(
    searchPage(pending[0]!.scope, numbered(6), '6', 20),
  );
  near(screen);
  expect(pending).toHaveLength(2);
  expect(pending[1]).toMatchObject({
    cursor: '6',
    scope: { context: 'renewed' },
  });
});

test('nothing loads ahead while a filter loads, and its result starts with one page', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  screen.apply('Price: Free');
  await waitFor(() => expect(pending).toHaveLength(3));
  near(screen, 0);
  await settled();
  expect(pending).toHaveLength(3);
  await pending[2]!.resolve();
  await settled();
  expect(pending).toHaveLength(3);
  expect(screen.rows()).toEqual(['any/all/free/any#1']);
  near(screen);
  expect(pending).toHaveLength(4);
  expect(pending[3]).toMatchObject({
    cursor: 'n',
    scope: { search: { price: 'free' } },
  });
});

test('loading ahead only adds rows after those being read', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  const data = () => screen.view.UNSAFE_getByType(FlatList).props.data;
  const before = data();
  const footer: string[] = [];
  const look = () =>
    footer.push(
      screen.view.queryByLabelText('Loading more events')
        ? 'loading'
        : screen.view.queryByRole('button', { name: 'Load more events' })
          ? 'button'
          : 'end',
    );
  look();
  near(screen);
  await settled();
  look();
  for (const left of [1200, 600, 0]) {
    near(screen, left);
    await settled();
    look();
  }
  expect(data()).toEqual(before);
  await pending[1]!.resolve();
  look();
  expect(footer).toEqual([
    'button',
    'loading',
    'loading',
    'loading',
    'loading',
    'end',
  ]);
  expect(data()[0]).toBe(before[0]);
  expect(data()).toHaveLength(2);
});

test('an expired context stops loading ahead until the list is restarted', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  await pending[1]!.reject(new CatalogError('INVALID_REQUEST', 'Expired'));
  await settled();
  for (const left of [1500, 700, 0, -60, 1200]) near(screen, left);
  await settled();
  expect(pending).toHaveLength(2);
  expect(screen.rows()).toHaveLength(1);
  expect(
    screen.view.getByRole('button', { name: 'Restart list' }),
  ).toBeTruthy();
});

test('leaving the list cancels the page that loads ahead', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  const signal = search.mock.calls[1]![3]!;
  expect(signal.aborted).toBe(false);
  screen.view.unmount();
  expect(signal.aborted).toBe(true);
});

test('a new day in mid-page drops that page and keeps as many rows', async () => {
  const pending = manual();
  const screen = await setup();
  await waitFor(() => expect(pending).toHaveLength(1));
  await pending[0]!.resolve(
    searchPage(pending[0]!.scope, numbered(6), '6', 20),
  );
  await settled();
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  session('tomorrow', '2026-09-19');
  screen.rerender();
  await waitFor(() => expect(pending).toHaveLength(3));
  expect(search.mock.calls[1]![3]!.aborted).toBe(true);
  // The old page arrives late, and the reader keeps scrolling.
  await pending[1]!.resolve();
  near(screen, 0);
  await settled();
  expect(pending).toHaveLength(3);
  expect(loaded(screen)).toEqual(numbered(6));
  await pending[2]!.resolve(
    searchPage(pending[2]!.scope, numbered(6), '6', 20),
  );
  await settled();
  near(screen);
  expect(pending).toHaveLength(4);
  expect(pending[3]).toMatchObject({
    cursor: '6',
    scope: { context: 'tomorrow' },
  });
});

// Defect D1. Append to EventListScreen.states.test.tsx. Fails on eae5593a.
test('a page is not followed by another before its rows are laid out', async () => {
  search.mockImplementation(pagedSearch(40));
  const screen = await setup();
  await screen.appears('event-6');
  near(screen, 1500);
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(12)));
  // The page is in the list, but the native content is still as tall as before.
  near(screen, 1490);
  near(screen, 1480);
  await settled();
  expect(search).toHaveBeenCalledTimes(2);
  // Its rows are laid out: 2,580 dp more. Then the reader comes near the end.
  scrollList(screen.view, { left: 4000 }, 6580);
  expect(search).toHaveBeenCalledTimes(2);
  scrollList(screen.view, { left: 1600 }, 6580);
  await waitFor(() => expect(search).toHaveBeenCalledTimes(3));
});

// Asks for the second page at a height of 4,000 dp and lets it arrive.
async function pageArrived() {
  search.mockImplementation(pagedSearch(40));
  const screen = await setup();
  await screen.appears('event-6');
  near(screen, 1500);
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(12)));
  return screen;
}

test.each([
  ['the footer grows', 4049, 400, 2],
  ['the footer shrinks', 3951, 400, 2],
  ['one short row is laid out', 4200, 400, 3],
  ['larger text', 9000, 400, 3],
  ['smaller text makes the list shorter', 3700, 400, 3],
  ['a turned phone keeps the height by chance', 4000, 800, 3],
])(
  'after a page arrives, %s: height %i, width %i gives %i requests',
  async (_, height, width, requests) => {
    const screen = await pageArrived();
    scrollList(screen.view, { left: 1000 }, height, width);
    await settled();
    expect(search).toHaveBeenCalledTimes(requests);
  },
);

test('a page dropped by a filter change can be loaded ahead again at the same height', async () => {
  const pending = manual();
  const screen = await setup();
  await first(pending);
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  screen.apply('Price: Free');
  await waitFor(() => expect(pending).toHaveLength(3));
  await pending[2]!.resolve();
  // Another list, with the same height by chance.
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(4));
  screen.press('Remove filter: Free');
  await settled();
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(5));
  expect(pending[4]).toMatchObject({
    cursor: 'n',
    scope: { search: { price: 'any' } },
  });
});

test('a refresh that shortens the list does not stop loading ahead', async () => {
  const screen = await pageArrived();
  search.mockImplementation(async (scope, cursor) =>
    pagedSearch(8)(scope, cursor, 6),
  );
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValue(context('coacalco', 'renewed'));
  screen.press('Refresh events');
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(6)));
  const before = search.mock.calls.length;
  near(screen);
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(8)));
  expect(search).toHaveBeenCalledTimes(before + 1);
});

test('when the size gives no sign of new rows, the button loads and loading ahead goes on', async () => {
  const screen = await pageArrived();
  // Smaller text removed what the new page added.
  for (const left of [1500, 800, 0]) scrollList(screen.view, { left }, 4150);
  await settled();
  expect(loaded(screen)).toEqual(numbered(12));
  screen.press('Load more events');
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(18)));
  scrollList(screen.view, { left: 1000 }, 6700);
  await waitFor(() => expect(loaded(screen)).toEqual(numbered(24)));
});

test('a page that arrives after a retry does not start another before it is laid out', async () => {
  const pending = manual();
  const screen = await setup();
  await waitFor(() => expect(pending).toHaveLength(1));
  const deliver = async (index: number, from: number) => {
    const { scope } = pending[index]!;
    await pending[index]!.resolve(
      searchPage(scope, numbered(from + 6).slice(from), String(from + 6), 40),
    );
    await settled();
  };
  await deliver(0, 0);
  near(screen);
  await waitFor(() => expect(pending).toHaveLength(2));
  await pending[1]!.reject(
    new CatalogError('UNAVAILABLE', 'Network interrupted'),
  );
  await settled();
  screen.press('Retry loading more');
  await waitFor(() => expect(pending).toHaveLength(3));
  await deliver(2, 6);
  // The error notice and then the loading indicator changed the footer.
  scrollList(screen.view, { left: 100 }, 4120);
  scrollList(screen.view, { left: 80 }, 4049);
  await settled();
  expect(pending).toHaveLength(3);
  scrollList(screen.view, { left: 1500 }, 6580);
  expect(pending).toHaveLength(4);
});

test('a failed save is reported once, not on every card', async () => {
  search.mockImplementation(async (scope) =>
    searchPage(scope, ['one', 'two', 'three'], null, 3),
  );
  const screen = await setup({}, undefined, {
    write: jest.fn().mockRejectedValueOnce(new Error('disk full')),
  });
  await screen.appears('two');
  await act(async () => screen.press('Save two'));
  await screen.appears(/could not be stored/);
  expect(screen.view.getAllByText(/could not be stored/)).toHaveLength(1);
  await act(async () => screen.press('Retry saving'));
  expect(screen.shows(/could not be stored/)).toBe(false);
});
test('without saved events, no card says that they are still loading', async () => {
  const screen = await setup({}, undefined, {
    read: () => Promise.reject(new Error('locked')),
  });
  await screen.appears('2 events');
  expect(screen.shows('Saving is not available')).toBe(true);
  expect(screen.shows('Loading saved state…')).toBe(false);
  expect(
    screen.view.getAllByRole('button', { name: 'Retry loading' }),
  ).toHaveLength(1);
});
test('a failed refresh of an empty list does not speak of loaded events', async () => {
  search.mockImplementation(async (scope) => searchPage(scope, [], null, 0));
  jest
    .mocked(getDiscoveryContext)
    .mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  const screen = await setup();
  await waitFor(() => expect(search).toHaveBeenCalled());
  await act(async () =>
    screen.view.UNSAFE_getByType(RefreshControl).props.onRefresh(),
  );
  await screen.appears('Catalog down');
  expect(screen.shows(/previously loaded/)).toBe(false);
});
test('a first load and a refresh that both fail are one message', async () => {
  const down = new CatalogError('UNAVAILABLE', 'Catalog down');
  search.mockRejectedValue(down);
  jest.mocked(getDiscoveryContext).mockRejectedValue(down);
  const screen = await setup();
  await screen.appears('Catalog down');
  await act(async () =>
    screen.view.UNSAFE_getByType(RefreshControl).props.onRefresh(),
  );
  await waitFor(() =>
    expect(
      screen.view.queryByRole('button', { name: 'Retry refresh' }),
    ).toBeTruthy(),
  );
  expect(screen.view.getAllByText(/Catalog down/)).toHaveLength(1);
});
