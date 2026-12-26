import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import EventsRoute from '../app/(tabs)/(discover)/events';
import MainTabs from '../app/(tabs)/_layout';
import InterestsRoute from '../app/interests';
import { DiscoverExperience } from '../bootstrap/DiscoverExperience';
import { createAreaPreference } from '../data/area-preference';
import { getAreas } from '../data/catalog';
import {
  getDiscoveryContext,
  getDiscoveryEvents,
} from '../data/discovery-catalog';
import { DiscoverySessionProvider } from '../data/discovery-session';
import { createInterests } from '../data/interests';
import { InterestsContext } from '../data/interests-context';
import { AreaPreferenceContext } from '../data/preferences';
import { SavedContext } from '../data/saved-context';
import { createSavedStore } from '../data/saved-store';
import { getSearchEvents } from '../data/search-catalog';
import { areas, context, page, searchPage } from './discovery-fixtures';
jest.mock('../data/catalog', () => ({
  ...jest.requireActual('../data/catalog'),
  getAreas: jest.fn(),
}));
jest.mock('../data/discovery-catalog', () => ({
  ...jest.requireActual('../data/discovery-catalog'),
  getDiscoveryContext: jest.fn(),
  getDiscoveryEvents: jest.fn(),
}));
jest.mock('../data/search-catalog', () => ({
  ...jest.requireActual('../data/search-catalog'),
  getSearchEvents: jest.fn(),
}));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((client) => client.clear()));
beforeEach(() => {
  jest
    .mocked(getAreas)
    .mockResolvedValue({ items: areas } as Awaited<
      ReturnType<typeof getAreas>
    >);
  jest
    .mocked(getDiscoveryContext)
    .mockImplementation(async (areaId) => context(areaId, `token-${areaId}`));
  jest
    .mocked(getDiscoveryEvents)
    .mockImplementation(async (scope) => page(scope, 'Discover event'));
  jest
    .mocked(getSearchEvents)
    .mockReset()
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.search.category?.join()} pick`], 'next', 3),
    );
});

async function app(
  initialUrl: string,
  read: () => Promise<string | null> = async () => null,
) {
  const preference = createAreaPreference({
    initialize: async () => {},
    read: async () => 'coacalco',
    write: async () => {},
  });
  const interests = createInterests({
    initialize: async () => {},
    read,
    write: async () => {},
  });
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  await Promise.all([preference.hydrate(), saved.hydrate()]);
  const hydration = interests.hydrate();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <AreaPreferenceContext.Provider value={preference}>
            <SavedContext.Provider value={saved}>
              <InterestsContext.Provider value={interests}>
                <DiscoverySessionProvider>
                  <Stack screenOptions={{ headerShown: false }} />
                </DiscoverySessionProvider>
              </InterestsContext.Provider>
            </SavedContext.Provider>
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/(discover)/events': EventsRoute,
      '(tabs)/search': () => null,
      '(tabs)/saved': () => null,
      '(tabs)/settings': () => null,
      interests: InterestsRoute,
    },
    { initialUrl },
  );
  return { hydration };
}
const press = (name: string) =>
  fireEvent.press(screen.getByRole('button', { name }));
const appears = (text: string) =>
  waitFor(() => expect(!!screen.queryByText(text)).toBe(true));

test('choosing on Discover, returning, seeing all and going back', async () => {
  await app('/');
  await appears('A little closer to what’s on.');
  press('Choose interests');
  await appears('What are you into?');
  fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }));
  fireEvent.press(screen.getByRole('checkbox', { name: 'Music' }));
  press('Done');
  await appears('music,art pick');
  expect(screen.queryByText('What are you into?')).toBeNull();
  await act(async () => {
    press('See all recommendations');
  });
  await appears('3 events');
  expect(!!screen.queryByRole('header', { name: 'Recommended For You' })).toBe(
    true,
  );
  expect(jest.mocked(getSearchEvents).mock.calls.at(-1)![0].search).toEqual({
    date: 'any',
    category: ['music', 'art'],
    price: 'any',
    time: 'any',
  });
  press('Back to Discover');
  await appears('A little closer to what’s on.');
  press('Edit interests: Music, Art');
  await appears('What are you into?');
  fireEvent.press(screen.getByRole('checkbox', { name: 'Music' }));
  act(() => router.back());
  await appears('art pick');
  expect(screen.queryByText('music,art pick')).toBeNull();
});
test('nothing is recommended or requested until stored interests have loaded', async () => {
  let release!: (value: string) => void;
  const { hydration } = await app(
    '/',
    () => new Promise<string>((resolve) => (release = resolve)),
  );
  await appears('A little closer to what’s on.');
  // A tap made while loading is kept, but is not yet the whole list.
  press('Choose interests');
  await appears('What are you into?');
  fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }));
  press('Done');
  await appears('Choose interests');
  expect(getSearchEvents).not.toHaveBeenCalled();
  await act(async () => {
    release('["market"]');
    await hydration;
  });
  await appears('market,art pick');
});
test('Discover says when interests could not be loaded and can retry', async () => {
  const read = jest
    .fn<Promise<string | null>, []>()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue('["art"]');
  await app('/', read);
  await waitFor(() =>
    expect(!!screen.queryByText(/interests could not be restored/)).toBe(true),
  );
  await act(async () => {
    press('Retry loading');
  });
  await appears('art pick');
  expect(screen.queryByText(/interests could not be restored/)).toBeNull();
});
test('Done falls back to Discover when the screen was opened directly', async () => {
  await app('/interests');
  await appears('What are you into?');
  await act(async () => {
    press('Done');
  });
  await appears('A little closer to what’s on.');
});
test('a recommendations link with unknown interests is refused', async () => {
  await app(
    '/events?areaId=coacalco&context=token-coacalco&date=default&interests=jazz',
  );
  await appears(
    'This event selection is no longer available. Choose a new selection from Discover.',
  );
  expect(getSearchEvents).not.toHaveBeenCalled();
});
test('returning to the app renews the section and an open list with the interests', async () => {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  const add = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_, listener) => {
      listeners.push(listener);
      return { remove: () => {} } as ReturnType<
        typeof AppState.addEventListener
      >;
    });
  await app('/', async () => '["art"]');
  await appears('art pick');
  await act(async () => {
    press('See all recommendations');
  });
  await appears('3 events');
  jest.mocked(getSearchEvents).mockClear();
  jest
    .mocked(getDiscoveryContext)
    .mockImplementation(async (areaId) => context(areaId, 'renewed'));
  await act(async () => {
    listeners.forEach((listener) => listener('active'));
  });
  await waitFor(() =>
    expect(jest.mocked(getSearchEvents).mock.calls.length).toBe(2),
  );
  for (const [scope] of jest.mocked(getSearchEvents).mock.calls) {
    expect(scope.context).toBe('renewed');
    expect(scope.search.category).toEqual(['art']);
  }
  await appears('art pick');
  add.mockRestore();
});
