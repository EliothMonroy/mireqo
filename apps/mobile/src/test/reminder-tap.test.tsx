import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import {
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  useLastNotificationResponse,
  type NotificationResponse,
} from 'expo-notifications';
import { useState, useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import DiscoverStack from '../app/(tabs)/(discover)/_layout';
import MainTabs from '../app/(tabs)/_layout';
import EventRoute from '../app/event';
import OnboardingStack from '../app/onboarding/_layout';
import WelcomeRoute from '../app/onboarding/index';
import { useOpenDiscover } from '../bootstrap/open-discover';
import { createLaunch, RootNavigator } from '../bootstrap/RootNavigator';
import { createAreaPreference } from '../data/area-preference';
import { AreaPreferenceContext } from '../data/preferences';
import { Sheet } from '../ui/Sheet';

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

function DiscoverRoute() {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Text onPress={() => setVisible(true)}>Discover tab</Text>
      <Sheet visible={visible} onClose={() => setVisible(false)}>
        <Text>Choose an area</Text>
      </Sheet>
    </>
  );
}
function SavedRoute() {
  return <Text onPress={useOpenDiscover()}>Saved tab</Text>;
}

// The phone's last tapped notification, as the library's hook hands it over.
let response: NotificationResponse | null = null;
const listeners = new Set<() => void>();
function publish(next: NotificationResponse | null) {
  response = next;
  listeners.forEach((listener) => listener());
}
let taps = 0;
const tapped = (
  identifier = 'mireqo.reminder:demo:coacalco:01',
  actionIdentifier = DEFAULT_ACTION_IDENTIFIER,
) =>
  ({
    actionIdentifier,
    notification: { date: ++taps, request: { identifier } },
  }) as unknown as NotificationResponse;
const tap = (next = tapped()) => act(async () => publish(next));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((client) => client.clear()));
beforeEach(() => {
  response = null;
  jest.mocked(useLastNotificationResponse).mockImplementation(() =>
    useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => response,
    ),
  );
  jest
    .mocked(clearLastNotificationResponse)
    .mockImplementation(() => publish(null));
});

async function start(areaId: string | null = 'coacalco', url = '/') {
  const preference = createAreaPreference({
    initialize: async () => {},
    read: async () => areaId,
    write: async () => {},
  });
  const client = new QueryClient();
  clients.push(client);
  const launch = createLaunch();
  const app = renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <AreaPreferenceContext.Provider value={preference}>
            <RootNavigator launch={launch} />
          </AreaPreferenceContext.Provider>
        </QueryClientProvider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': DiscoverStack,
      '(tabs)/(discover)/index': DiscoverRoute,
      '(tabs)/(discover)/events': () => <Text>Event list</Text>,
      '(tabs)/search': () => null,
      '(tabs)/saved': SavedRoute,
      '(tabs)/settings': () => null,
      'onboarding/_layout': OnboardingStack,
      'onboarding/index': WelcomeRoute,
      'onboarding/area': () => null,
      'onboarding/interests': () => null,
      interests: () => null,
      about: () => <Text>About route</Text>,
      event: EventRoute,
    },
    { initialUrl: url },
  );
  return { app, hydrate: () => act(() => preference.hydrate()) };
}
const details = 'Details of demo:coacalco:01';
const shows = (text: string) =>
  waitFor(() => expect(screen.queryByText(text)).toBeTruthy());
const leave = async (text = details) =>
  act(async () => {
    fireEvent.press(screen.getByText(text));
  });

test('a tap that started the app opens the event once the area is read', async () => {
  publish(tapped());
  const { hydrate } = await start();
  expect(screen.queryByText(details)).toBeNull();
  await hydrate();
  await shows(details);
  expect(clearLastNotificationResponse).toHaveBeenCalled();
  await leave();
  await shows('Discover tab');
  expect(screen.queryByText(details)).toBeNull();
  expect(router.canGoBack()).toBe(false);
});

test('a tap while the app is open leads Back to Discover', async () => {
  const { hydrate } = await start();
  await hydrate();
  await act(async () => router.navigate('/saved'));
  await shows('Saved tab');
  await tap();
  await shows(details);
  await leave();
  await shows('Discover tab');
  expect(router.canGoBack()).toBe(false);
});

test('a tap replaces screens that were open over the tabs', async () => {
  const { hydrate } = await start();
  await hydrate();
  await act(async () => router.push('/about'));
  await act(async () => router.push('/event?id=other'));
  await shows('Details of other');
  await tap();
  await shows(details);
  await leave();
  await shows('Discover tab');
  expect(screen.queryByText('About route')).toBeNull();
  expect(router.canGoBack()).toBe(false);
});

test('the same tap is not acted on again, and a later one is', async () => {
  const { hydrate } = await start();
  await hydrate();
  const first = tapped();
  await tap(first);
  await leave();
  await tap(first);
  expect(screen.queryByText(details)).toBeNull();
  await tap();
  await shows(details);
});

test('a tap before onboarding opens the event and returns to Welcome', async () => {
  publish(tapped());
  const { hydrate } = await start(null);
  await hydrate();
  await shows(details);
  await leave();
  await shows('Discover something to do');
});

test.each([
  ['an invalid event', 'mireqo.reminder:../../about'],
  ['no event', 'mireqo.reminder:'],
  ['another notification', 'demo:coacalco:01'],
])('a tap naming %s opens nothing', async (_, identifier) => {
  const { hydrate } = await start();
  await hydrate();
  await tap(tapped(identifier));
  await shows('Discover tab');
  expect(screen.queryByText(/Details of|invalid/)).toBeNull();
  expect(router.canGoBack()).toBe(false);
});

test('a tap with a list open leads Back to Discover, then out of the app', async () => {
  const { hydrate } = await start();
  await hydrate();
  for (let time = 0; time < 2; time++) {
    await act(async () => router.push('/events'));
    await shows('Event list');
    await act(async () => router.push('/event?id=other'));
    await shows('Details of other');
    await tap();
    await shows(details);
    await leave();
    await shows('Discover tab');
    expect(screen.queryByText('Event list')).toBeNull();
    expect(router.canGoBack()).toBe(false);
  }
});

test('a tap closes an open sheet, which would cover the event', async () => {
  const { hydrate } = await start();
  await hydrate();
  await leave('Discover tab');
  await shows('Choose an area');
  await tap();
  await shows(details);
  await leave();
  await shows('Discover tab');
  expect(screen.queryByText('Choose an area')).toBeNull();
});

test('Saved leads to Discover itself, not to a list that was open there', async () => {
  const { hydrate } = await start();
  await hydrate();
  for (let time = 0; time < 2; time++) {
    await act(async () => router.push('/events'));
    await shows('Event list');
    await act(async () => router.navigate('/saved'));
    await leave('Saved tab');
    await shows('Discover tab');
    expect(screen.queryByText('Event list')).toBeNull();
    expect(router.canGoBack()).toBe(false);
  }
});
