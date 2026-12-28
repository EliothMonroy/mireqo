import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import MainTabs from '../app/(tabs)/_layout';
import EventRoute from '../app/event';
import OnboardingStack from '../app/onboarding/_layout';
import WelcomeRoute from '../app/onboarding/index';
import AreaRoute from '../app/onboarding/area';
import OnboardingInterestsRoute from '../app/onboarding/interests';
import { DiscoverExperience } from '../bootstrap/DiscoverExperience';
import { createLaunch, RootNavigator } from '../bootstrap/RootNavigator';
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
jest.mock('../features/event-details/EventDetailsScreen', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    EventDetailsScreen: ({
      id,
      onBack,
    }: {
      id: string;
      onBack: () => void;
    }) => <Text onPress={onBack}>{`Details of ${id}`}</Text>,
  };
});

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
    .mockImplementation(async (scope) =>
      page(scope, `Event in ${scope.areaId}`),
    );
  jest
    .mocked(getSearchEvents)
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.search.category?.join()} pick`], 'next', 3),
    );
});

// What the phone keeps, which outlives the app as it does across a restart.
function phone(areaId: string | null = null) {
  const data = { areaId, interests: null as string | null };
  return {
    data,
    read: jest.fn(async () => data.areaId),
    write: jest.fn(async (id: string) => {
      data.areaId = id;
    }),
  };
}

async function start(
  device: ReturnType<typeof phone>,
  {
    url = '/',
    // null leaves the launch to the navigator, as the app does.
    launch = createLaunch() as ReturnType<typeof createLaunch> | null,
  } = {},
) {
  const preference = createAreaPreference({
    initialize: async () => {},
    read: device.read,
    write: device.write,
  });
  const interests = createInterests({
    initialize: async () => {},
    read: async () => device.data.interests,
    write: async (_, value) => {
      device.data.interests = value;
    },
  });
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  await Promise.all([saved.hydrate(), interests.hydrate()]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  const app = renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <AreaPreferenceContext.Provider value={preference}>
            <SavedContext.Provider value={saved}>
              <InterestsContext.Provider value={interests}>
                <DiscoverySessionProvider>
                  <RootNavigator launch={launch ?? undefined} />
                </DiscoverySessionProvider>
              </InterestsContext.Provider>
            </SavedContext.Provider>
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverExperience,
      '(tabs)/(discover)/events': () => <Text>Events route</Text>,
      '(tabs)/search': () => null,
      '(tabs)/saved': () => null,
      '(tabs)/settings': () => null,
      'onboarding/_layout': OnboardingStack,
      'onboarding/index': WelcomeRoute,
      'onboarding/area': AreaRoute,
      'onboarding/interests': OnboardingInterestsRoute,
      interests: () => <Text>Interests route</Text>,
      about: () => <Text>About route</Text>,
      event: EventRoute,
    },
    { initialUrl: url },
  );
  // Nothing is drawn until the stored area has been read.
  const early =
    screen.queryByText(welcome) ??
    screen.queryByText(discover) ??
    screen.queryByText('Saved');
  await act(() => preference.hydrate());
  return { app, early, preference, launch: launch! };
}
const press = async (name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole('button', { name }));
  });
const shows = (text: string | RegExp) =>
  waitFor(() => expect(screen.queryAllByText(text).length).toBeGreaterThan(0));
const back = () => act(async () => router.back());
const choose = (index: number) =>
  `Choose ${areas[index]!.name}, ${areas[index]!.administrativeContext}`;
const welcome = 'Discover something to do';
const areaTitle = 'Where do you want to explore?';
const interestsTitle = 'What are you into?';
const discover = 'A little closer to what’s on.';
const tabsShown = () => !!screen.queryByText('Saved');
const unsaved =
  'Your area changed, but could not be saved for next time. Retry saving.';

test('a first launch goes through the three steps to Discover', async () => {
  const device = phone();
  const { early, launch } = await start(device);
  expect(early).toBeNull();
  await shows(welcome);
  expect(screen.getByRole('header', { name: welcome })).toBeTruthy();
  expect(tabsShown()).toBe(false);
  expect(router.canGoBack()).toBe(false);
  await press('Get Started');
  await shows(areaTitle);
  await shows('A first look at Mireqo');
  expect(tabsShown()).toBe(false);
  await press(choose(1));
  await shows(interestsTitle);
  expect(tabsShown()).toBe(false);
  expect(device.data.areaId).toBe('tultitlan');
  expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }));
  });
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  await press('Continue');
  await shows(discover);
  await shows(/Event in tultitlan/);
  await shows(/art pick/);
  expect(tabsShown()).toBe(true);
  expect(screen.queryByText(interestsTitle)).toBeNull();
  expect(router.canGoBack()).toBe(false);
  expect(launch.read()).toBe(false);
});
test('Back goes to the previous step and keeps what was chosen', async () => {
  await start(phone());
  await press('Get Started');
  await press(choose(0));
  await shows(interestsTitle);
  await act(async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: 'Music' }));
  });
  await back();
  await shows(areaTitle);
  expect(screen.getByRole('button', { name: choose(0) })).toBeSelected();
  await back();
  await shows(welcome);
  expect(router.canGoBack()).toBe(false);
  await press('Get Started');
  await press(choose(0));
  await shows(interestsTitle);
  expect(screen.getByRole('checkbox', { name: 'Music' })).toBeChecked();
});
test('interests can be skipped', async () => {
  const device = phone();
  await start(device);
  await press('Get Started');
  await press(choose(0));
  await press('Skip');
  await shows(discover);
  expect(device.data.interests).toBeNull();
  expect(router.canGoBack()).toBe(false);
});
test('closing before an area is chosen starts at Welcome again', async () => {
  const device = phone();
  const first = await start(device);
  await press('Get Started');
  await shows(areaTitle);
  first.app.unmount();
  await start(device);
  await shows(welcome);
});
test('closing after an area is chosen opens Discover next time', async () => {
  const device = phone();
  const first = await start(device);
  await press('Get Started');
  await press(choose(0));
  await shows(interestsTitle);
  first.app.unmount();
  await start(device);
  await shows(discover);
  expect(screen.queryByText(welcome)).toBeNull();
});
test('a screen recreated during onboarding stays in onboarding', async () => {
  const device = phone();
  const first = await start(device);
  await press('Get Started');
  await press(choose(0));
  first.app.unmount();
  await start(device, { launch: first.launch });
  await shows(welcome);
  expect(tabsShown()).toBe(false);
});
test('a person with a stored area opens Discover', async () => {
  const device = phone('coacalco');
  const { early } = await start(device);
  expect(early).toBeNull();
  await shows(discover);
  expect(screen.queryByText(welcome)).toBeNull();
  expect(device.write).not.toHaveBeenCalled();
});
test('a person with a stored area is not asked for one while areas load', async () => {
  let finish = () => {};
  jest.mocked(getAreas).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () =>
        resolve({ items: areas } as Awaited<ReturnType<typeof getAreas>>);
    }),
  );
  await start(phone('coacalco'));
  expect(screen.getByLabelText('Restoring your area')).toBeTruthy();
  expect(screen.queryByText('Good things\nare close by.')).toBeNull();
  await act(async () => finish());
  await shows(discover);
});
test('onboarding addresses do not reopen it', async () => {
  await start(phone('coacalco'), { url: '/onboarding' });
  await shows(discover);
  expect(screen.queryByText(welcome)).toBeNull();
});
test.each(['/interests', '/about', '/events', '/onboarding'])(
  '%s before onboarding shows Welcome',
  async (url) => {
    await start(phone(), { url });
    await shows(welcome);
    expect(screen.queryByText(/route$/)).toBeNull();
    expect(tabsShown()).toBe(false);
  },
);
test('an event link opens before onboarding, and leaving shows Welcome', async () => {
  await start(phone(), { url: '/event?id=one' });
  await shows('Details of one');
  expect(screen.queryByText(welcome)).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByText('Details of one'));
  });
  await shows(welcome);
  expect(screen.queryByText('Details of one')).toBeNull();
  expect(router.canGoBack()).toBe(false);
});
test('an invalid event link also leads to Welcome', async () => {
  await start(phone(), { url: '/event?id=' });
  await press('Back to Discover');
  await shows(welcome);
});
test.each([
  ['an area', 'coacalco', discover],
  ['no area', null, welcome],
])(
  'after a failed read, a retry that finds %s leads on',
  async (_, stored, expected) => {
    const device = phone(stored);
    device.read.mockRejectedValueOnce(new Error('unavailable'));
    await start(device);
    await shows('Good things\nare close by.');
    expect(screen.queryByText(welcome)).toBeNull();
    await press('Retry local preferences');
    await shows(expected);
    expect(tabsShown()).toBe(stored !== null);
  },
);
test('a failed save keeps the session and offers a retry on the last step', async () => {
  const device = phone();
  device.write.mockRejectedValueOnce(new Error('disk full'));
  const first = await start(device);
  await press('Get Started');
  await press(choose(0));
  await shows(interestsTitle);
  await shows(unsaved);
  await press('Skip');
  await shows(/Event in coacalco/);
  first.app.unmount();
  const second = await start(device);
  await shows(welcome);
  second.app.unmount();
  device.write.mockRejectedValueOnce(new Error('disk full'));
  await start(device);
  await press('Get Started');
  await press(choose(0));
  await shows(unsaved);
  await press('Retry local preferences');
  expect(screen.queryByText(unsaved)).toBeNull();
  expect(device.data.areaId).toBe('coacalco');
});
test('areas that fail to load can be retried on the area step', async () => {
  jest
    .mocked(getAreas)
    .mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'No connection'));
  await start(phone());
  await shows(welcome);
  await press('Get Started');
  await shows('No connection');
  await press('Try loading areas again');
  await shows('coacalco');
  await press(choose(0));
  await shows(interestsTitle);
});
test('a stored area that is no longer offered shows the selector', async () => {
  await start(phone('closed'));
  await shows('Good things\nare close by.');
  expect(screen.queryByText(welcome)).toBeNull();
  await press(choose(0));
  await shows(discover);
});
test('a second tap on a step does not add it twice', async () => {
  await start(phone());
  const twice = async (name: string) => {
    const button = screen.getByRole('button', { name });
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
  };
  await twice('Get Started');
  await twice(choose(0));
  await shows(interestsTitle);
  await back();
  await shows(areaTitle);
  await back();
  await shows(welcome);
  expect(router.canGoBack()).toBe(false);
});
test('an event link opened during onboarding returns to the same step', async () => {
  await start(phone());
  await press('Get Started');
  await press(choose(0));
  await shows(interestsTitle);
  await act(async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }));
  });
  await act(async () => router.push('/event?id=one'));
  await shows('Details of one');
  await act(async () => {
    fireEvent.press(screen.getByText('Details of one'));
  });
  await shows(interestsTitle);
  expect(screen.getByRole('checkbox', { name: 'Art' })).toBeChecked();
  expect(tabsShown()).toBe(false);
});
// Last: this launch is shared by the whole process.
test('the app keeps the launch decision when its screens are recreated', async () => {
  const device = phone();
  const first = await start(device, { launch: null });
  await press('Get Started');
  await press(choose(0));
  first.app.unmount();
  await start(device, { launch: null });
  await shows(welcome);
  expect(tabsShown()).toBe(false);
});
