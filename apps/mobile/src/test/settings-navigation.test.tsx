import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { Appearance } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import MainTabs from '../app/(tabs)/_layout';
import SettingsRoute from '../app/(tabs)/settings';
import AboutRoute from '../app/about';
import InterestsRoute from '../app/interests';
import { AppearanceGate } from '../bootstrap/AppearanceGate';
import { DiscoverExperience } from '../bootstrap/DiscoverExperience';
import { createAppearance } from '../data/appearance';
import { AppearanceContext } from '../data/appearance-context';
import { createAreaPreference } from '../data/area-preference';
import { CatalogError, getAreas } from '../data/catalog';
import {
  getDiscoveryContext,
  getDiscoveryEvents,
} from '../data/discovery-catalog';
import { DiscoverySessionProvider } from '../data/discovery-session';
import { createInterests } from '../data/interests';
import { InterestsContext } from '../data/interests-context';
import { AreaPreferenceContext } from '../data/preferences';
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

const second = areas[1]!;
const clients: QueryClient[] = [];
let apply: jest.SpyInstance;
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  apply.mockRestore();
});
beforeEach(() => {
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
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
    .mockImplementation(async (scope) =>
      page(scope, `Event in ${scope.areaId}`),
    );
  jest
    .mocked(getSearchEvents)
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.search.category?.join()} pick`], 'next', 3),
    );
});

async function app(
  initialUrl: string,
  areaId: string | null = 'coacalco',
  areaStorage: { read?: jest.Mock; write?: jest.Mock } = {},
) {
  const keyValues = {
    initialize: async () => {},
    read: async () => null,
    write: async () => {},
  };
  const preference = createAreaPreference({
    initialize: async () => {},
    read: async () => areaId,
    write: async () => {},
    ...areaStorage,
  });
  const appearance = createAppearance(keyValues);
  const interests = createInterests(keyValues);
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  await Promise.all([preference.hydrate(), saved.hydrate()]);
  await interests.hydrate();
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
              <InterestsContext.Provider value={interests}>
                <RemindersContext.Provider value={reminders}>
                  <AppearanceContext.Provider value={appearance}>
                    <DiscoverySessionProvider>
                      <AppearanceGate>
                        <Stack screenOptions={{ headerShown: false }} />
                      </AppearanceGate>
                    </DiscoverySessionProvider>
                  </AppearanceContext.Provider>
                </RemindersContext.Provider>
              </InterestsContext.Provider>
            </SavedContext.Provider>
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/search': () => null,
      '(tabs)/saved': () => null,
      '(tabs)/settings': SettingsRoute,
      interests: InterestsRoute,
      about: AboutRoute,
    },
    { initialUrl },
  );
  // The app opens once the appearance has been read.
  await act(() => appearance.hydrate());
}
const press = async (name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole('button', { name }));
  });
const appears = (name: string) =>
  waitFor(() => expect(!!screen.queryByRole('button', { name })).toBe(true));
const shows = (text: string) =>
  waitFor(() => expect(!!screen.queryByText(text)).toBe(true));

test('interests and About open from the Settings tab and return to it', async () => {
  await app('/');
  await shows('A little closer to what’s on.');
  await act(async () => {
    fireEvent.press(screen.getByText('Settings'));
  });
  await appears('Interests, None chosen');
  await press('Interests, None chosen');
  await shows('What are you into?');
  await act(async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }));
  });
  await press('Done');
  await appears('Interests, Art');
  await press('About Mireqo');
  await shows('Privacy');
  await act(async () => router.back());
  await appears('About Mireqo');
  expect(screen.queryByText('Privacy')).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  });
  expect(apply.mock.calls).toEqual([['dark']]);
});
test('an area chosen in Settings is used by Discover', async () => {
  await app('/');
  await shows('A little closer to what’s on.');
  await act(async () => {
    fireEvent.press(screen.getByText('Settings'));
  });
  await appears('Location, coacalco');
  await press('Location, coacalco');
  await press(`Choose ${second.name}, ${second.administrativeContext}`);
  await appears(`Location, ${second.name}`);
  await act(async () => {
    fireEvent.press(screen.getByText('Discover'));
  });
  await waitFor(() =>
    expect(
      screen.queryAllByText(new RegExp(`Event in ${second.id}`)).length,
    ).toBeGreaterThan(0),
  );
});
test('Settings works without an area, and the selector can be closed', async () => {
  await app('/settings', null);
  await appears('Location, Choose an area');
  await press('Location, Choose an area');
  await press('Close area selection');
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeNull();
});
test('a chosen area that cannot be loaded is not reported as missing', async () => {
  jest
    .mocked(getAreas)
    .mockRejectedValue(new CatalogError('UNAVAILABLE', 'No connection'));
  await app('/settings');
  await appears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  await shows('No connection');
  // Announced by TalkBack: the message appears without anybody touching it.
  let region = screen.getByText('No connection').parent;
  while (region && !region.props.accessibilityLiveRegion)
    region = region.parent;
  expect(region?.props.accessibilityLiveRegion).toBe('polite');
});
test('an area that cannot be kept is not dropped silently', async () => {
  const read = jest
    .fn()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue('coacalco');
  const write = jest.fn().mockRejectedValueOnce(new Error('disk full'));
  await app('/settings', null, { read, write });
  await appears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  const choose = `Choose ${second.name}, ${second.administrativeContext}`;
  await press(choose);
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeTruthy();
  await press('Close area selection');
  await press('Retry local preferences');
  await appears('Location, coacalco');
  await press('Location, coacalco');
  await press(choose);
  await appears(`Location, ${second.name}`);
  await shows(
    'Your area changed, but could not be saved for next time. Retry saving.',
  );
  await press('Retry local preferences');
  expect(write).toHaveBeenLastCalledWith(second.id);
  expect(screen.queryByText(/could not be saved/)).toBeNull();
});
test('About opened directly goes to Settings when done', async () => {
  await app('/about');
  await shows('Privacy');
  await press('Done');
  await appears('About Mireqo');
});

test('an area chosen while the stored one is read again is not lost silently', async () => {
  let answer!: (areaId: string) => void;
  const read = jest
    .fn()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockImplementation(() => new Promise((done) => (answer = done)));
  await app('/settings', null, { read });
  await appears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  // The last one is on the sheet; the first is on Settings, under it.
  await act(async () => {
    fireEvent.press(
      screen
        .getAllByRole('button', { name: 'Retry local preferences' })
        .at(-1)!,
    );
  });
  await press(`Choose ${second.name}, ${second.administrativeContext}`);
  // The choice cannot be kept yet, so the sheet stays and shows that it loads.
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeTruthy();
  expect(screen.getByLabelText('Loading supported areas')).toBeTruthy();
  await act(async () => answer('coacalco'));
  await press(`Choose ${second.name}, ${second.administrativeContext}`);
  await appears(`Location, ${second.name}`);
});
