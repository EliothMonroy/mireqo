import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ComponentType, ReactNode } from 'react';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import MainTabs from '../app/(tabs)/_layout';
import { DiscoverExperience } from '../bootstrap/DiscoverExperience';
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
import { getSearchEvents } from '../data/search-catalog';
import { areas, context, page, searchPage } from './discovery-fixtures';
import { testReminders } from './reminders-fixtures';
import { memory, savedStore, testClient } from './stores';

/** The usual answers. The test file mocks the three catalog modules itself. */
export function answerCatalog() {
  jest.mocked(getAreas).mockReset().mockResolvedValue({ items: areas });
  jest
    .mocked(getDiscoveryContext)
    .mockReset()
    .mockImplementation(async (areaId) => context(areaId, `token-${areaId}`));
  jest
    .mocked(getDiscoveryEvents)
    .mockReset()
    .mockImplementation(async (scope) =>
      page(scope, `Event in ${scope.areaId}`),
    );
  jest
    .mocked(getSearchEvents)
    .mockReset()
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.search.category?.join()} pick`], 'next', 3),
    );
}

const makeStores = () => ({
  preference: createAreaPreference(memory({ 'selected-area': 'coacalco' })),
  interests: createInterests(memory()),
  recents: createRecentSearches(memory()),
  appearance: createAppearance(memory()),
  saved: savedStore(),
});

/**
 * The app with its real tabs and Discover; the other tabs are empty unless
 * `routes` has them. Its stores have been read, except those in `stores`: the
 * test reads these when it wants to.
 */
export async function renderApp({
  routes = {},
  initialUrl = '/',
  root = <Stack screenOptions={{ headerShown: false }} />,
  stores = {},
}: {
  routes?: Record<string, ComponentType>;
  initialUrl?: string;
  root?: ReactNode;
  stores?: Partial<ReturnType<typeof makeStores>>;
} = {}) {
  const defaults = makeStores();
  await Promise.all(Object.values(defaults).map((store) => store.hydrate()));
  const { preference, interests, recents, appearance, saved } = {
    ...defaults,
    ...stores,
  };
  const reminders = testReminders(saved);
  const client = testClient();
  return renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <AreaPreferenceContext.Provider value={preference}>
            <SavedContext.Provider value={saved}>
              <RecentSearchesContext.Provider value={recents}>
                <InterestsContext.Provider value={interests}>
                  <AppearanceContext.Provider value={appearance}>
                    <RemindersContext.Provider value={reminders}>
                      <DiscoverySessionProvider>
                        {root}
                      </DiscoverySessionProvider>
                    </RemindersContext.Provider>
                  </AppearanceContext.Provider>
                </InterestsContext.Provider>
              </RecentSearchesContext.Provider>
            </SavedContext.Provider>
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/search': () => null,
      '(tabs)/saved': () => null,
      '(tabs)/settings': () => null,
      ...routes,
    },
    { initialUrl },
  );
}

const pressRole = (role: 'button' | 'checkbox', name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole(role, { name }));
  });
export const press = (name: string) => pressRole('button', name);
export const check = (name: string) => pressRole('checkbox', name);
export const has = (button: string) =>
  !!screen.queryByRole('button', { name: button });
export const appears = (text: string | RegExp) =>
  waitFor(() => expect(screen.queryAllByText(text).length).toBeGreaterThan(0));
export const buttonAppears = (name: string) =>
  waitFor(() => expect(has(name)).toBe(true));
