import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import MainTabs from '../app/(tabs)/_layout';
import { DiscoverExperience } from '../bootstrap/DiscoverExperience';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { createAreaPreference } from '../data/area-preference';
import { getAreas } from '../data/catalog';
import {
  getDiscoveryContext,
  getDiscoveryEvents,
} from '../data/discovery-catalog';
import { DiscoverySessionProvider } from '../data/discovery-session';
import { AreaPreferenceContext } from '../data/preferences';
import { createInterests } from '../data/interests';
import { InterestsContext } from '../data/interests-context';
import { createRecentSearches } from '../data/recent-searches';
import { RecentSearchesContext } from '../data/recent-searches-context';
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

test('Search keeps its state across details and tabs, apart from Discover but sharing the area', async () => {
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
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.areaId} result`]),
    );
  const preference = createAreaPreference({
    initialize: async () => {},
    read: async () => 'coacalco',
    write: async () => {},
  });
  const recents = createRecentSearches({
    initialize: async () => {},
    read: async () => null,
    write: async () => {},
  });
  const interests = createInterests({
    initialize: async () => {},
    read: async () => null,
    write: async () => {},
  });
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  await Promise.all([
    preference.hydrate(),
    recents.hydrate(),
    interests.hydrate(),
    saved.hydrate(),
  ]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <AreaPreferenceContext.Provider value={preference}>
            <SavedContext.Provider value={saved}>
              <RecentSearchesContext.Provider value={recents}>
                <InterestsContext.Provider value={interests}>
                  <DiscoverySessionProvider>
                    <Stack screenOptions={{ headerShown: false }} />
                  </DiscoverySessionProvider>
                </InterestsContext.Provider>
              </RecentSearchesContext.Provider>
            </SavedContext.Provider>
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': () => <Text>Saved tab</Text>,
      '(tabs)/settings': () => null,
      event: () => <Text>Event details</Text>,
    },
    { initialUrl: '/search' },
  );
  const press = (name: string) =>
    fireEvent.press(screen.getByRole('button', { name }));
  const field = () => screen.getByLabelText('Search events');
  const appears = (text: string) =>
    waitFor(() => expect(!!screen.queryByText(text)).toBe(true));
  const searches = () => jest.mocked(getSearchEvents).mock.calls;

  await waitFor(() =>
    expect(!!screen.queryByLabelText('Search events')).toBe(true),
  );
  fireEvent(field(), 'focus');
  fireEvent.changeText(field(), 'jazz');
  fireEvent(field(), 'submitEditing', { nativeEvent: { text: 'jazz' } });
  await appears('coacalco result');
  press('Filters');
  press('Price: Free');
  press('Apply filters');
  await appears('coacalco result');
  expect(searches()).toHaveLength(2);

  press('Open coacalco result');
  await appears('Event details');
  act(() => router.back());
  expect(field().props.value).toBe('jazz');
  expect(!!screen.queryByRole('button', { name: 'Filters (1)' })).toBe(true);

  act(() => router.navigate('/saved'));
  await appears('Saved tab');
  act(() => router.navigate('/'));
  await appears('A little closer to what’s on.');
  press('Date: Today');
  await waitFor(() =>
    expect(
      jest
        .mocked(getDiscoveryEvents)
        .mock.calls.some(([scope]) => scope.date === 'today'),
    ).toBe(true),
  );
  expect(
    jest
      .mocked(getDiscoveryEvents)
      .mock.calls.every(([scope]) => !('price' in scope)),
  ).toBe(true);
  press('Change area, currently coacalco');
  press('Choose tultitlan, Estado de México');

  act(() => router.navigate('/search'));
  await appears('tultitlan result');
  expect(field().props.value).toBe('jazz');
  expect(searches().at(-1)![0].search).toMatchObject({
    q: 'jazz',
    date: 'any',
    price: 'free',
  });
  expect(searches()).toHaveLength(3);
  client.clear();
});
