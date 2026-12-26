import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import EventsRoute from '../app/(tabs)/(discover)/events';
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

test('list filters survive details and tabs, and never reach Discover or Search', async () => {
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
    .mockImplementation(async (scope) => searchPage(scope, ['List event']));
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
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/(discover)/events': EventsRoute,
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': () => <Text>Saved tab</Text>,
      '(tabs)/settings': () => null,
      event: () => <Text>Event details</Text>,
    },
    { initialUrl: '/' },
  );
  const press = (name: string) =>
    fireEvent.press(screen.getByRole('button', { name }));
  const has = (name: string) => !!screen.queryByRole('button', { name });
  const appears = (text: string) =>
    waitFor(() => expect(!!screen.queryByText(text)).toBe(true));
  const openList = () =>
    act(() =>
      router.push({
        pathname: '/events',
        params: {
          areaId: 'coacalco',
          context: 'token-coacalco',
          date: 'today',
        },
      }),
    );

  await appears('A little closer to what’s on.');
  openList();
  await appears('List event');
  press('Filters (1)');
  press('Price: Free');
  press('Apply filters');
  await appears('List event');
  press('Open List event');
  await appears('Event details');
  act(() => router.back());
  expect(has('Filters (2)')).toBe(true);
  expect(has('Remove filter: Free')).toBe(true);

  act(() => router.navigate('/search'));
  await waitFor(() =>
    expect(!!screen.queryByLabelText('Search events')).toBe(true),
  );
  expect(has('Filters')).toBe(true);
  act(() => router.navigate('/saved'));
  await appears('Saved tab');
  // The tab bar restores the tab as it was left; a route to "/" would not.
  fireEvent.press(screen.getByText('Discover'));
  await appears('1 event');
  expect(has('Filters (2)')).toBe(true);
  expect(has('Remove filter: Today')).toBe(true);
  const requests = jest.mocked(getSearchEvents).mock.calls.length;
  expect(requests).toBe(2);

  press('Back to Discover');
  await appears('A little closer to what’s on.');
  // Discover keeps its own date and never asks for the list's price.
  expect(
    jest
      .mocked(getDiscoveryEvents)
      .mock.calls.every(
        ([scope]) => scope.date === 'default' && !('price' in scope),
      ),
  ).toBe(true);
  // Leaving the list discards its filters.
  openList();
  await appears('1 event');
  expect(has('Filters (1)')).toBe(true);
  client.clear();
});
