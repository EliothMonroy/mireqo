import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import MainTabs from '../app/(tabs)/_layout';
import SettingsRoute from '../app/(tabs)/settings';
import InterestsRoute from '../app/interests';
import { DiscoverExperience } from '../bootstrap/DiscoverExperience';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { createAppearance } from '../data/appearance';
import { AppearanceContext } from '../data/appearance-context';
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
import { createRecentSearches } from '../data/recent-searches';
import { RecentSearchesContext } from '../data/recent-searches-context';
import { RemindersContext } from '../data/reminders-context';
import { SavedContext } from '../data/saved-context';
import { testReminders } from './reminders-fixtures';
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
    .mockImplementation(async (scope) => page(scope, `${scope.areaId} event`));
  jest
    .mocked(getSearchEvents)
    .mockImplementation(async (scope) =>
      searchPage(scope, [
        `${scope.areaId} ${scope.search.category?.join() || 'result'}`,
      ]),
    );
});

test('changes made in Settings reach Discover and Search that are already open', async () => {
  const keyValues = {
    initialize: async () => {},
    read: async () => null,
    write: async () => {},
  };
  const preference = createAreaPreference({
    initialize: async () => {},
    read: async () => 'coacalco',
    write: async () => {},
  });
  const appearance = createAppearance(keyValues);
  const interests = createInterests(keyValues);
  const recents = createRecentSearches(keyValues);
  const savedWrite = jest.fn(async () => {});
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: savedWrite,
  });
  await Promise.all(
    [preference, appearance, interests, recents, saved].map((store) =>
      store.hydrate(),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  const reminders = testReminders(saved);
  renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <AreaPreferenceContext.Provider value={preference}>
            <SavedContext.Provider value={saved}>
              <RecentSearchesContext.Provider value={recents}>
                <InterestsContext.Provider value={interests}>
                  <RemindersContext.Provider value={reminders}>
                    <AppearanceContext.Provider value={appearance}>
                      <DiscoverySessionProvider>
                        <Stack screenOptions={{ headerShown: false }} />
                      </DiscoverySessionProvider>
                    </AppearanceContext.Provider>
                  </RemindersContext.Provider>
                </InterestsContext.Provider>
              </RecentSearchesContext.Provider>
            </SavedContext.Provider>
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': () => null,
      '(tabs)/settings': SettingsRoute,
      interests: InterestsRoute,
    },
    { initialUrl: '/' },
  );
  const press = (name: string) =>
    act(async () => {
      fireEvent.press(screen.getByRole('button', { name }));
    });
  const appears = (text: string) =>
    waitFor(() => expect(!!screen.queryByText(text)).toBe(true));
  const go = (path: '/' | '/search' | '/settings') =>
    act(async () => router.navigate(path));
  const field = () => screen.getByLabelText('Search events');

  await appears('A little closer to what’s on.');
  await press('Date: Today');
  await go('/search');
  fireEvent(field(), 'focus');
  fireEvent.changeText(field(), 'jazz');
  fireEvent(field(), 'submitEditing', { nativeEvent: { text: 'jazz' } });
  await appears('coacalco result');

  await go('/settings');
  // Choosing the same area again only closes the selector.
  await press('Location, coacalco');
  await press('Choose coacalco, Estado de México');
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeNull();
  await press('Location, coacalco');
  await press('Choose tultitlan, Estado de México');
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeNull();
  expect(!!screen.queryByRole('button', { name: 'Location, tultitlan' })).toBe(
    true,
  );
  await press('Interests, None chosen');
  await act(async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }));
  });
  await press('Done');
  expect(!!screen.queryByRole('button', { name: 'Interests, Art' })).toBe(true);

  await go('/search');
  await appears('tultitlan result');
  expect(field().props.value).toBe('jazz');
  await go('/');
  await appears('tultitlan art');
  expect(
    !!screen.queryByRole('button', {
      name: 'Change area, currently tultitlan',
    }),
  ).toBe(true);
  expect(jest.mocked(getDiscoveryEvents).mock.calls.at(-1)![0]).toMatchObject({
    areaId: 'tultitlan',
    date: 'today',
  });
  expect(savedWrite).not.toHaveBeenCalled();
});
