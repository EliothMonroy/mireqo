import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Modal } from 'react-native';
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
import { context, searchPage, areas } from '../../test/discovery-fixtures';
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
) {
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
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
  await pending[1]!.reject(new Error('Network interrupted'));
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

test('local midnight keeps a custom date that has passed, and the sheet asks again', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  screen.apply('Date: Custom date', 'Friday, September 18, 2026');
  await screen.appears('2 events');
  session('midnight', '2026-09-19');
  screen.rerender();
  await waitFor(() => expect(lastSearch().context).toBe('midnight'));
  // As in Search: the applied day stays until changed; only the sheet's draft
  // drops it (R02 in the search records).
  expect(lastSearch().search).toMatchObject({
    date: 'custom',
    from: '2026-09-18',
    to: '2026-09-18',
  });
  expect(screen.chips()).toEqual(['Remove filter: Sep 18']);
  screen.open();
  expect(
    screen.view.getByRole('button', { name: 'Apply filters' }).props
      .accessibilityState,
  ).toMatchObject({ disabled: true });
});

// ---- Empty, error, offline, placeholders -----------------------------------

test('an error under a filter shows no rows, total or empty message and recovers', async () => {
  const screen = await setup();
  await screen.appears('2 events');
  search.mockRejectedValueOnce(new Error('Catalog down'));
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
      if (cursor && fail) throw new Error('Network interrupted');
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
