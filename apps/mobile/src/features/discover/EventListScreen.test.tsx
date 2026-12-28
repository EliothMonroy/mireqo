import { SavedContext } from '../../data/saved-context';
import { createSavedStore } from '../../data/saved-store';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Modal } from 'react-native';
import { EventListScreen } from './EventListScreen';
import { CatalogError } from '../../data/catalog';
import { getDiscoveryContext } from '../../data/discovery-catalog';
import type { DiscoveryScope } from '../../domain/discovery-filters';
import { useDiscoverySession } from '../../data/discovery-session';
import { getSearchEvents } from '../../data/search-catalog';
import { context, searchPage, areas } from '../../test/discovery-fixtures';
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
const request = () => search.mock.calls.at(-1)![0].search;
const scope: DiscoveryScope = {
  areaId: 'coacalco',
  context: 'generation',
  date: 'default',
};
const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));
beforeEach(() => {
  jest
    .mocked(useDiscoverySession)
    .mockReturnValue({ context: context(), areas } as ReturnType<
      typeof useDiscoverySession
    >);
  search.mockReset();
  search.mockImplementation(async (value) => searchPage(value, ['Jazz night']));
});

async function setup(initialScope: Partial<DiscoveryScope> = {}) {
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  await saved.hydrate();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const onBack = jest.fn();
  const view = render(
    <QueryClientProvider client={client}>
      <SavedContext.Provider value={saved}>
        <EventListScreen
          initialScope={{ ...scope, ...initialScope }}
          onBack={onBack}
        />
      </SavedContext.Provider>
    </QueryClientProvider>,
  );
  cleanups.push(() => {
    view.unmount();
    client.clear();
  });
  const press = (name: string) =>
    fireEvent.press(view.getByRole('button', { name }));
  const has = (name: string) => !!view.queryByRole('button', { name });
  const shows = (content: string | RegExp) => !!view.queryByText(content);
  const appears = (content: string | RegExp) =>
    waitFor(() => expect(shows(content)).toBe(true));
  const apply = (...choices: string[]) => {
    fireEvent.press(view.getByRole('button', { name: /^Filters( \(\d+\))?$/ }));
    choices.forEach(press);
    press('Apply filters');
  };
  return { view, onBack, press, has, shows, appears, apply };
}

test('first page has structured placeholders; pagination and refresh retain real cards without replacing them', async () => {
  let finish!: (result: ReturnType<typeof searchPage>) => void;
  search.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const first = () => search.mock.calls[0]![0];
  const screen = await setup();
  const placeholders = () =>
    screen.view.queryAllByTestId('event-card-placeholder', {
      includeHiddenElements: true,
    });
  expect(
    screen.view.getByRole('progressbar', { name: 'Loading events' }),
  ).toBeTruthy();
  expect(placeholders()).toHaveLength(2);
  await act(async () =>
    finish(searchPage(first(), ['First event'], 'more', 2)),
  );
  await screen.appears('First event');
  expect(screen.shows('2 events')).toBe(true);
  expect(placeholders()).toHaveLength(0);
  screen.press('Load more events');
  await waitFor(() =>
    expect(screen.view.getByLabelText('Loading more events')).toBeTruthy(),
  );
  expect(screen.shows('First event')).toBe(true);
  expect(placeholders()).toHaveLength(0);
  await act(async () => finish(searchPage(first(), ['Second event'], null, 2)));
  await screen.appears('Second event');
  jest
    .mocked(getDiscoveryContext)
    .mockImplementation(() => new Promise(() => {}));
  screen.press('Refresh events');
  await waitFor(() => expect(getDiscoveryContext).toHaveBeenCalled());
  expect(screen.shows('First event')).toBe(true);
  expect(screen.shows('Second event')).toBe(true);
  expect(placeholders()).toHaveLength(0);
});

test('a failed next page keeps the rows and can be retried', async () => {
  search.mockImplementation(async (value, cursor) =>
    cursor
      ? searchPage(value, ['two'], null, 2)
      : searchPage(value, ['one'], 'next', 2),
  );
  const screen = await setup();
  await screen.appears('one');
  search.mockRejectedValueOnce(
    new CatalogError('UNAVAILABLE', 'Network interrupted'),
  );
  screen.press('Load more events');
  await screen.appears('Network interrupted');
  expect(screen.shows('one')).toBe(true);
  screen.press('Retry loading more');
  await screen.appears('two');
  expect(screen.shows('one')).toBe(true);
});

test('pull to refresh and a renewed session context keep the applied filters', async () => {
  const screen = await setup();
  await screen.appears('Jazz night');
  screen.apply('Price: Free');
  await screen.appears('Jazz night');
  expect(request().price).toBe('free');
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValue(context('coacalco', 'renewed'));
  screen.press('Refresh events');
  await waitFor(() =>
    expect(search.mock.calls.at(-1)![0].context).toBe('renewed'),
  );
  expect(request().price).toBe('free');
  jest.mocked(useDiscoverySession).mockReturnValue({
    context: context('coacalco', 'later'),
    areas,
  } as ReturnType<typeof useDiscoverySession>);
  search.mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  // Any render picks up the session's newer context.
  screen.press('Filters (1)');
  screen.press('Close filters without applying');
  await waitFor(() =>
    expect(search.mock.calls.at(-1)![0].context).toBe('later'),
  );
  // Rows loaded for this selection stay while the new generation fails.
  await screen.appears(/Showing previously loaded events/);
  expect(screen.shows('Jazz night')).toBe(true);
  expect(screen.shows(/Updating results/)).toBe(true);
});

test.each([
  ['Happening Today', { collection: 'today' }, 'Date', { date: 'today' }],
  ['This Weekend', { collection: 'weekend' }, 'Date', { date: 'weekend' }],
  ['Free Events', { collection: 'free' }, 'Price', { price: 'free' }],
  ['Music', { collection: 'music' }, 'Category', { category: ['music'] }],
  ['Art', { category: 'art' }, 'Category', { category: ['art'] }],
] as const)(
  '%s keeps its condition: no chip, count, section or reset',
  async (title, initial, fixed, condition) => {
    const screen = await setup(initial);
    await screen.appears('Jazz night');
    expect(screen.view.getByRole('header', { name: title })).toBeTruthy();
    expect(request()).toMatchObject(condition);
    expect(screen.has('Filters')).toBe(true);
    expect(screen.has('Filters (1)')).toBe(false);
    expect(screen.view.queryByRole('button', { name: /^Remove filter/ })).toBe(
      null,
    );
    screen.press('Filters');
    for (const section of ['Date', 'Category', 'Price', 'Time of day'])
      expect(!!screen.view.queryByRole('header', { name: section })).toBe(
        section !== fixed,
      );
    screen.press('Time: Night');
    screen.press('Reset');
    screen.press('Apply filters');
    expect(request()).toMatchObject(condition);
  },
);

test('a Discover date arrives as a removable filter and names the untitled list', async () => {
  const screen = await setup({ date: 'today' });
  await screen.appears('Jazz night');
  expect(screen.view.getByRole('header', { name: 'All events' })).toBeTruthy();
  expect(screen.has('Filters (1)')).toBe(true);
  expect(request().date).toBe('today');
  screen.press('Remove filter: Today');
  await waitFor(() => expect(request().date).toBe('any'));
  expect(
    screen.view.getByRole('header', { name: 'All upcoming events' }),
  ).toBeTruthy();
  expect(screen.has('Filters')).toBe(true);
  screen.apply('Date: Tomorrow');
  await waitFor(() => expect(request().date).toBe('tomorrow'));
  expect(screen.view.getByRole('header', { name: 'All events' })).toBeTruthy();
});

test('filters combine, are removed one by one and reset, including the Discover date', async () => {
  const screen = await setup({ date: 'week', category: 'art' });
  await screen.appears('Jazz night');
  screen.apply('Price: Paid', 'Time: Evening');
  await waitFor(() =>
    expect(request()).toEqual({
      date: 'week',
      category: ['art'],
      price: 'paid',
      time: 'evening',
    }),
  );
  expect(screen.has('Filters (3)')).toBe(true);
  screen.press('Remove filter: Paid');
  expect(screen.has('Filters (2)')).toBe(true);
  await waitFor(() => expect(request().price).toBe('any'));
  screen.press('Filters (2)');
  screen.press('Reset');
  screen.press('Apply filters');
  await waitFor(() =>
    expect(request()).toEqual({
      date: 'any',
      category: ['art'],
      price: 'any',
      time: 'any',
    }),
  );
  expect(screen.has('Filters')).toBe(true);
});

test('the calendar uses the browsing date and a custom range is requested', async () => {
  const screen = await setup();
  await screen.appears('Jazz night');
  screen.apply('Date: Custom date', 'Saturday, September 19, 2026');
  await waitFor(() =>
    expect(request()).toMatchObject({
      date: 'custom',
      from: '2026-09-19',
      to: '2026-09-19',
    }),
  );
  expect(screen.has('Remove filter: Sep 19')).toBe(true);
});

test('a dismissed draft changes nothing and the next opening is fresh', async () => {
  const screen = await setup();
  await screen.appears('Jazz night');
  screen.press('Filters');
  screen.press('Price: Free');
  screen.press('Close filters without applying');
  expect(search).toHaveBeenCalledTimes(1);
  expect(screen.view.UNSAFE_getByType(Modal).props.visible).toBe(false);
  screen.press('Filters');
  expect(
    screen.view.getByRole('button', { name: 'Price: Free' }).props
      .accessibilityState,
  ).toEqual({ selected: false });
});

test('rows and totals are never shown under another filter', async () => {
  const screen = await setup();
  await screen.appears('1 event');
  search.mockImplementation(() => new Promise(() => {}));
  screen.apply('Price: Free');
  expect(screen.shows('Jazz night')).toBe(false);
  expect(screen.shows('1 event')).toBe(false);
  expect(screen.has('Load more events')).toBe(false);
  expect(screen.has('Remove filter: Free')).toBe(true);
  expect(
    screen.view.getByRole('progressbar', { name: 'Loading events' }),
  ).toBeTruthy();
  screen.press('Remove filter: Free');
  expect(screen.shows('Jazz night')).toBe(true);
  expect(screen.shows('1 event')).toBe(true);
});

test('an empty filtered list can clear filters and keeps the way back', async () => {
  search.mockImplementation(async (value) =>
    searchPage(value, value.search.price === 'free' ? [] : ['Jazz night']),
  );
  const screen = await setup();
  await screen.appears('Jazz night');
  screen.apply('Price: Free');
  await screen.appears('No events match these filters.');
  expect(screen.shows('0 events')).toBe(true);
  screen.press('Choose another selection');
  expect(screen.onBack).toHaveBeenCalled();
  screen.press('Clear filters');
  await screen.appears('Jazz night');
  expect(screen.has('Filters')).toBe(true);
});

test('an empty list without filters keeps its message', async () => {
  search.mockImplementation(async (value) => searchPage(value, []));
  const screen = await setup({ collection: 'free' });
  await screen.appears(/No events match this selection\./);
  expect(screen.has('Clear filters')).toBe(false);
  expect(screen.has('Choose another selection')).toBe(true);
});
test('a recommendations list keeps its interests fixed and combines them with filters', async () => {
  const { view, press, has, appears, apply } = await setup({
    interests: ['music', 'art'],
    date: 'today',
  });
  await appears('Jazz night');
  expect(
    view.getByRole('header', { name: 'Recommended For You' }),
  ).toBeTruthy();
  expect(view.getByText('Based on your interests: Music, Art')).toBeTruthy();
  expect(has('Filters (1)')).toBe(true);
  expect(has('Remove filter: Music')).toBe(false);
  expect(request()).toEqual({
    date: 'today',
    category: ['music', 'art'],
    price: 'any',
    time: 'any',
  });
  press('Filters (1)');
  expect(view.queryByRole('header', { name: 'Category' })).toBeNull();
  press('Close filters without applying');
  apply('Price: Free');
  await appears('Jazz night');
  expect(request()).toMatchObject({
    category: ['music', 'art'],
    price: 'free',
  });
  press('Filters (2)');
  press('Reset');
  press('Apply filters');
  await appears('Jazz night');
  expect(request()).toEqual({
    date: 'any',
    category: ['music', 'art'],
    price: 'any',
    time: 'any',
  });
  expect(has('Filters')).toBe(true);
});
