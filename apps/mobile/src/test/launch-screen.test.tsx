import { act, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import type { ReactElement } from 'react';
import { Text } from 'react-native';

// The phone's launch screen: Expo Router hides it, unless the app took over.
const phone = { shown: true, appDecides: false };
const hide = () => {
  phone.shown = false;
};
const launchScreen = {
  hide,
  internalPreventAutoHideAsync: async () => true,
  internalMaybeHideAsync: async () => {
    if (!phone.appDecides) hide();
  },
};
// The chosen area, the last thing the app reads before its first screen. The
// test decides when that ends.
const mockArea = { finish: () => {}, fail: () => {}, read: Promise.resolve() };
jest.mock('../data/preference-sqlite', () => ({
  sqlitePreferences: () => ({
    initialize: async () => {},
    read: async (key: string) => {
      if (key === 'selected-area') await mockArea.read;
      return null;
    },
    write: async () => {},
  }),
}));
jest.mock('../data/saved-sqlite');
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: true }),
  addNetworkStateListener: () => ({ remove: () => {} }),
}));

// Twice: what is drawn at the end of the first asks for another frame.
const wait = async () => {
  await act(() => jest.advanceTimersByTimeAsync(100));
  await act(() => jest.advanceTimersByTimeAsync(100));
};

async function start(initialUrl: string) {
  phone.shown = true;
  phone.appDecides = false;
  jest.mocked(SplashScreen.hide).mockImplementation(hide);
  jest
    .mocked(SplashScreen.preventAutoHideAsync)
    .mockImplementation(async () => (phone.appDecides = true));
  Object.assign(globalThis.expo.modules, { ExpoSplashScreen: launchScreen });
  mockArea.read = new Promise((resolve, reject) => {
    mockArea.finish = resolve;
    mockArea.fail = reject;
  });
  globalThis.fetch = jest.fn(() => new Promise<Response>(() => {}));
  const { renderRouter } = jest.requireActual<
    typeof import('expo-router/testing-library')
  >('expo-router/testing-library');
  // It hides the launch screen once in the life of the app; this is a new one.
  jest
    .requireActual<{
      setHasAttemptedToHideSplash: (value: boolean) => void;
    }>('expo-router/build/global-state/store')
    .setHasAttemptedToHideSplash(false);
  const { default: RootLayout } = jest.requireActual<{
    default: () => ReactElement;
  }>('../app/_layout');
  renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/index': () => <Text>Discover</Text>,
      'onboarding/index': () => <Text>First screen</Text>,
      interests: () => null,
      about: () => null,
      event: () => null,
    },
    { initialUrl },
  );
  await wait();
}

// Expo Router's list of pages. It never hides the launch screen itself. First,
// because the app's layout is loaded only once.
test('a page drawn without the app’s layout does not keep the launch screen', async () => {
  // The page shows the address of the development server.
  Object.assign(globalThis, { location: { origin: 'http://localhost:8081' } });
  await start('/_sitemap');
  expect(screen.getByTestId('expo-router-sitemap')).toBeTruthy();
  expect(phone.shown).toBe(false);
});

// Before the next test: the app remembers that a person is new until it closes.
test('the launch screen also leaves when the area cannot be read', async () => {
  await start('/');
  expect(phone.shown).toBe(true);
  mockArea.fail();
  await wait();
  expect(screen.getByText('Discover')).toBeTruthy();
  expect(phone.shown).toBe(false);
});

test('the launch screen stays until the first screen is drawn, then leaves without a fade', async () => {
  await start('/');
  expect(screen.queryByText('First screen')).toBeNull();
  expect(phone.shown).toBe(true);
  mockArea.finish();
  await wait();
  expect(screen.getByText('First screen')).toBeTruthy();
  expect(phone.shown).toBe(false);
  // Android fades for 0.4 seconds unless it is told not to.
  expect(SplashScreen.setOptions).toHaveBeenCalledWith({ duration: 0 });
});
