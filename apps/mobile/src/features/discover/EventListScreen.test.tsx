import { act, waitFor } from '@testing-library/react-native';
import { RefreshControl } from 'react-native';
import { CatalogError } from '../../data/catalog';
import { getDiscoveryContext } from '../../data/discovery-catalog';
import { getSearchEvents } from '../../data/search-catalog';
import { context, searchPage } from '../../test/discovery-fixtures';
import { browse, setup } from '../../test/event-list-screen';
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../data/search-catalog');
jest.mock('../../data/discovery-catalog');
jest.mock('../../data/discovery-session', () => ({
  ...jest.requireActual('../../data/discovery-session'),
  useDiscoverySession: jest.fn(),
}));

const search = jest.mocked(getSearchEvents);
const request = () => search.mock.calls.at(-1)![0].search;
beforeEach(() => {
  browse(context());
  search.mockReset();
  search.mockImplementation(async (value) => searchPage(value, ['Jazz night']));
});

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

test('pull to refresh and a renewed session context keep the applied filters', async () => {
  const screen = await setup();
  await screen.appears('Jazz night');
  screen.apply('Price: Free');
  await screen.appears('Jazz night');
  expect(request().price).toBe('free');
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValue(context('coacalco', 'renewed'));
  act(() => screen.view.UNSAFE_getByType(RefreshControl).props.onRefresh());
  await waitFor(() =>
    expect(search.mock.calls.at(-1)![0].context).toBe('renewed'),
  );
  expect(request().price).toBe('free');
  search.mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  browse(context('coacalco', 'later'));
  screen.rerender();
  await waitFor(() =>
    expect(search.mock.calls.at(-1)![0].context).toBe('later'),
  );
  // Rows loaded for this selection stay while the new generation fails.
  await screen.appears(/Showing previously loaded events/);
  expect(screen.shows('Jazz night')).toBe(true);
  expect(screen.shows(/Updating results/)).toBe(true);
});

test.each([
  ['Happening Today', { collection: 'today' }, 'Date'],
  ['This Weekend', { collection: 'weekend' }, 'Date'],
  ['Free Events', { collection: 'free' }, 'Price'],
  ['Music', { collection: 'music' }, 'Category'],
  ['Art', { category: 'art' }, 'Category'],
] as const)(
  '%s is named and offers no section for its own condition',
  async (title, initial, fixed) => {
    const screen = await setup(initial);
    await screen.appears('Jazz night');
    expect(screen.view.getByRole('header', { name: title })).toBeTruthy();
    screen.press('Filters');
    for (const section of ['Date', 'Category', 'Price', 'Time of day'])
      expect(!!screen.view.queryByRole('header', { name: section })).toBe(
        section !== fixed,
      );
  },
);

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
