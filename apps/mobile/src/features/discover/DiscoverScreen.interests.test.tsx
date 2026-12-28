import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DiscoveryCategory } from '@mireqo/contracts';
import { CatalogError } from '../../data/catalog';
import { getDiscoveryEvents } from '../../data/discovery-catalog';
import type { DiscoverySession } from '../../data/discovery-session';
import { getSearchEvents } from '../../data/search-catalog';
import { context, page, searchPage } from '../../test/discovery-fixtures';
import { DiscoverScreen } from './DiscoverScreen';

jest.mock('../../data/discovery-catalog', () => ({
  ...jest.requireActual('../../data/discovery-catalog'),
  getDiscoveryEvents: jest.fn(),
}));
jest.mock('../../data/search-catalog', () => ({
  ...jest.requireActual('../../data/search-catalog'),
  getSearchEvents: jest.fn(),
}));
jest.mock('./DiscoveryParts', () => ({
  ...jest.requireActual('./DiscoveryParts'),
  Card: ({ event }: { event: { title: string } }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text>{event.title}</Text>;
  },
}));

const search = jest.mocked(getSearchEvents);
const session: DiscoverySession = {
  areas: [],
  areasLoading: false,
  areasError: null,
  retryAreas: jest.fn(),
  selectedArea: context().area,
  hydrating: false,
  persistenceError: null,
  selectArea: jest.fn(),
  retryPersistence: jest.fn(),
  date: 'default',
  setDate: jest.fn(),
  context: context(),
  contextError: null,
  contextLoading: false,
  refresh: jest.fn(),
  isOffline: false,
};
const clients: QueryClient[] = [];
beforeEach(() => {
  jest
    .mocked(getDiscoveryEvents)
    .mockImplementation(async (scope) => page(scope, 'Discover event'));
  search
    .mockReset()
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.search.category?.join()} pick`], 'next', 3),
    );
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

function discover(
  interests: DiscoveryCategory[],
  data: Partial<DiscoverySession> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  const open = jest.fn();
  const choose = jest.fn();
  const element = (
    next: DiscoveryCategory[],
    over: Partial<DiscoverySession>,
  ) => (
    <QueryClientProvider client={client}>
      <DiscoverScreen
        data={{ ...session, ...over }}
        interests={next}
        onChooseInterests={choose}
        onChangeArea={jest.fn()}
        onOpen={open}
      />
    </QueryClientProvider>
  );
  const view = render(element(interests, data));
  return {
    view,
    open,
    choose,
    update: (next = interests, over = data) =>
      view.rerender(element(next, over)),
    headers: () =>
      view
        .getAllByRole('header')
        .map((header) => [header.props.children].flat().join('')),
  };
}
const shown = (view: ReturnType<typeof render>, text: string) =>
  waitFor(() => expect(view.getByText(text)).toBeTruthy());

test('without interests there is a way to choose them, no section and no request', async () => {
  const { view, choose, headers } = discover([]);
  await waitFor(() =>
    expect(view.getAllByText('Discover event').length).toBeGreaterThan(0),
  );
  expect(headers()).not.toContain('Recommended For You');
  expect(headers()).toContain('Music');
  expect(search).not.toHaveBeenCalled();
  fireEvent.press(view.getByRole('button', { name: 'Choose interests' }));
  expect(choose).toHaveBeenCalled();
});
test('interests can be chosen without a browsing context', () => {
  const { view, choose } = discover(['art'], {
    context: undefined,
    isOffline: true,
  });
  fireEvent.press(view.getByRole('button', { name: 'Edit interests: Art' }));
  expect(choose).toHaveBeenCalled();
  expect(search).not.toHaveBeenCalled();
});
test('recommendations come first, ask for exactly the interests and open the full list', async () => {
  const { view, open, headers } = discover(['music', 'art']);
  await shown(view, 'music,art pick');
  expect(view.getByText('Based on your interests: Music, Art')).toBeTruthy();
  expect(
    view.getByRole('button', { name: 'Edit interests: Music, Art' }),
  ).toBeTruthy();
  expect(headers().indexOf('Recommended For You')).toBeLessThan(
    headers().indexOf('All upcoming events'),
  );
  expect(headers()).toContain('Music');
  expect(search.mock.calls.map((call) => call.slice(0, 3))).toEqual([
    [
      {
        areaId: 'coacalco',
        context: 'generation',
        search: {
          date: 'any',
          category: ['music', 'art'],
          price: 'any',
          time: 'any',
        },
      },
      null,
      2,
    ],
  ]);
  fireEvent.press(
    view.getByRole('button', { name: 'See all recommendations' }),
  );
  expect(open).toHaveBeenCalledWith({
    areaId: 'coacalco',
    context: 'generation',
    date: 'default',
    interests: ['music', 'art'],
  });
});
test('the Music section is left out when Music is the only interest', async () => {
  const { view, headers } = discover(['music']);
  await shown(view, 'music pick');
  expect(headers()).not.toContain('Music');
});
test('changed interests, dates and areas never show the earlier rows', async () => {
  const { view, update } = discover(['art']);
  await shown(view, 'art pick');
  search.mockImplementation(() => new Promise(() => {}));
  update(['market']);
  expect(view.queryByText('art pick')).toBeNull();
  expect(
    view.getByRole('progressbar', { name: 'Loading recommendations' }),
  ).toBeTruthy();
  update(['art'], { date: 'today' });
  expect(view.queryByText('art pick')).toBeNull();
  expect(search.mock.calls.at(-1)![0].search).toMatchObject({
    date: 'today',
    category: ['art'],
  });
  update(['art'], {
    selectedArea: context('tultitlan').area,
    context: context('tultitlan', 'other'),
  });
  expect(view.queryByText('art pick')).toBeNull();
  update([]);
  expect(view.queryByText('Recommended For You')).toBeNull();
});
test('a new browsing context renews the section and keeps rows if it fails', async () => {
  const { view, update } = discover(['art']);
  await shown(view, 'art pick');
  search.mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  update(['art'], { context: context('coacalco', 'renewed') });
  await shown(view, 'Showing previously loaded events. Catalog down');
  expect(view.getByText('art pick')).toBeTruthy();
  expect(search.mock.calls.at(-1)![0].context).toBe('renewed');
});
test('no matching events leaves the section out', async () => {
  search.mockImplementation(async (scope) => searchPage(scope, []));
  const { view } = discover(['art']);
  expect(view.getByText('Recommended For You')).toBeTruthy();
  // Not waitFor, whose time limit a busy machine can pass. The first turn lets
  // the request settle; the later ones let the query client's timer report it.
  await act(async () => {
    for (let turn = 0; turn < 3; turn++)
      await new Promise((done) => setTimeout(done, 0));
  });
  expect(view.queryByText('Recommended For You')).toBeNull();
  expect(search).toHaveBeenCalledTimes(1);
});
test('a failed load has a retry and leaves the rest of Discover usable', async () => {
  search.mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'Catalog down'));
  const { view } = discover(['art']);
  await shown(view, 'Catalog down');
  expect(view.getByRole('button', { name: 'Browse Art' })).toBeTruthy();
  await act(async () => {
    fireEvent.press(
      view.getByRole('button', { name: 'Retry recommendations' }),
    );
  });
  await shown(view, 'art pick');
});
test('an expired context asks for a new one', async () => {
  search.mockRejectedValue(new CatalogError('INVALID_REQUEST', 'Expired'));
  const { view } = discover(['art']);
  await shown(view, 'Expired');
  fireEvent.press(view.getByRole('button', { name: 'Refresh discovery' }));
  expect(session.refresh).toHaveBeenCalled();
});
test('switching back and forth, or failing, never brings back other rows', async () => {
  const { view, update } = discover(['art']);
  await shown(view, 'art pick');
  search.mockImplementation(() => new Promise(() => {}));
  update(['market']);
  expect(view.queryByText('art pick')).toBeNull();
  update(['art']);
  expect(view.getByText('art pick')).toBeTruthy();
  search.mockRejectedValue(new CatalogError('UNAVAILABLE', 'Catalog down'));
  update(['outdoors']);
  await shown(view, 'Catalog down');
  expect(view.queryByText('art pick')).toBeNull();
  expect(view.queryByText(/previously loaded/)).toBeNull();
});
test('all four interests are asked for and named', async () => {
  const { view, headers } = discover(['music', 'market', 'art', 'outdoors']);
  await shown(view, 'music,market,art,outdoors pick');
  expect(
    view.getByText('Based on your interests: Music, Market, Art, Outdoors'),
  ).toBeTruthy();
  expect(headers()).toContain('Music');
});
