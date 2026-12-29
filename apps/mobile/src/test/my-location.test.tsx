import { act, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Linking, Platform, Text } from 'react-native';
import SettingsRoute from '../app/(tabs)/settings';
import OnboardingStack from '../app/onboarding/_layout';
import WelcomeRoute from '../app/onboarding/index';
import AreaRoute from '../app/onboarding/area';
import { createLaunch, RootNavigator } from '../bootstrap/RootNavigator';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { createAreaPreference } from '../data/area-preference';
import { CatalogError, getAreas } from '../data/catalog';
import {
  getDiscoveryContext,
  getDiscoveryEvents,
} from '../data/discovery-catalog';
import { locateDevice, type DeviceLocation } from '../data/device-location';
import { MyLocation } from '../features/location/MyLocation';
import {
  answerCatalog,
  appears,
  buttonAppears,
  has,
  press,
  renderApp,
} from './app-harness';
import { areas, savedEvent } from './discovery-fixtures';
import { memory, savedStore } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');
jest.mock('../data/device-location');

const locate = jest.mocked(locateDevice);
const found = (latitude: number, longitude: number): DeviceLocation => ({
  status: 'found',
  place: { latitude, longitude, accuracy: 20 },
});
const inTultitlan = found(19.6451, -99.1693);
const inTlalnepantla = found(19.5405, -99.195);
const notAllowed =
  'Mireqo can’t see your location. Choose an area below instead.';
const useMine = 'Use My Location';

beforeEach(() => {
  answerCatalog();
  locate.mockReset().mockResolvedValue(inTultitlan);
});
/** A lookup that ends when the test says so. */
function slowly() {
  let answer = (_: DeviceLocation) => {};
  locate.mockReturnValueOnce(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  return (location: DeviceLocation) => act(async () => answer(location));
}
async function startNew() {
  const preference = createAreaPreference(memory());
  await preference.hydrate();
  await renderApp({
    routes: {
      'onboarding/_layout': OnboardingStack,
      'onboarding/index': WelcomeRoute,
      'onboarding/area': AreaRoute,
      'onboarding/interests': () => <Text>Interests step</Text>,
      interests: () => null,
      about: () => null,
      event: () => null,
    },
    root: <RootNavigator launch={createLaunch()} />,
    stores: { preference },
  });
  await press('Get Started');
  await buttonAppears(useMine);
  return () => preference.getSnapshot().items[0];
}
async function startInSettings() {
  const saved = savedStore([savedEvent()]);
  await saved.hydrate();
  await renderApp({
    routes: {
      '(tabs)/search': SearchExperience,
      '(tabs)/settings': SettingsRoute,
    },
    initialUrl: '/settings',
    stores: { saved },
  });
  await buttonAppears('Location, coacalco');
  await press('Location, coacalco');
  await buttonAppears(useMine);
  return saved;
}

test('onboarding goes on with the area the person is in', async () => {
  const chosen = await startNew();
  expect(locate).not.toHaveBeenCalled();
  await press(useMine);
  await appears('Interests step');
  expect(chosen()).toBe('tultitlan');
});
test('the sheet closes, and Discover and Search show the found area', async () => {
  const saved = await startInSettings();
  await press(useMine);
  await buttonAppears('Location, tultitlan');
  expect(has(useMine)).toBe(false);
  await act(async () => router.navigate('/'));
  await buttonAppears('Change area, currently tultitlan');
  await act(async () => router.navigate('/search'));
  await buttonAppears('Change area, currently tultitlan');
  expect(Object.keys(saved.getSnapshot().entries)).toEqual(['one']);
});
test('being in the area already chosen just closes the sheet', async () => {
  locate.mockResolvedValue(found(19.6325, -99.0934));
  await startInSettings();
  await press(useMine);
  expect(has(useMine)).toBe(false);
  expect(has('Location, coacalco')).toBe(true);
});
test('outside every area, nothing changes until the closest one is accepted', async () => {
  locate.mockResolvedValue(inTlalnepantla);
  const chosen = await startNew();
  await press(useMine);
  await appears(
    'You’re outside the areas Mireqo covers. The closest is tultitlan, about 4 km away.',
  );
  expect(chosen()).toBeUndefined();
  await press('Explore tultitlan');
  await appears('Interests step');
  expect(chosen()).toBe('tultitlan');
});
test.each([
  ['denied', notAllowed, false],
  ['blocked', notAllowed, true],
  [
    'unavailable',
    'We couldn’t find your location. Try again, or choose an area below.',
    false,
  ],
] as const)(
  'when the lookup is %s, a message says so and the list works',
  async (status, message, settings) => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    locate.mockResolvedValue({ status });
    const chosen = await startNew();
    await press(useMine);
    await appears(message);
    expect(has('Open Settings')).toBe(settings);
    if (settings) await press('Open Settings');
    expect(open).toHaveBeenCalledTimes(settings ? 1 : 0);
    await press(`Choose ${areas[0]!.name}, ${areas[0]!.administrativeContext}`);
    await appears('Interests step');
    expect(chosen()).toBe(areas[0]!.id);
    open.mockRestore();
  },
);
test('while looking, the button says so and a second tap does nothing', async () => {
  const answer = slowly();
  await startNew();
  await press(useMine);
  expect(has(useMine)).toBe(false);
  expect(
    screen.getByRole('button', { name: 'Finding your area…' }),
  ).toBeDisabled();
  await press('Finding your area…');
  expect(locate).toHaveBeenCalledTimes(1);
  await answer({ status: 'unavailable' });
  // The message leaves when another search starts.
  slowly();
  await press(useMine);
  expect(screen.queryByText(/couldn’t find your location/)).toBeNull();
});
test('an area chosen by hand wins over a late answer', async () => {
  const answer = slowly();
  const chosen = await startNew();
  await press(useMine);
  await press(`Choose ${areas[0]!.name}, ${areas[0]!.administrativeContext}`);
  await appears('Interests step');
  await act(async () => router.back());
  await answer(inTultitlan);
  expect(chosen()).toBe(areas[0]!.id);
  expect(screen.queryByText('Interests step')).toBeNull();
});
test('a late answer after closing the sheet changes nothing', async () => {
  const answer = slowly();
  await startInSettings();
  await press(useMine);
  await press('Close area selection');
  await answer(inTultitlan);
  expect(has('Location, coacalco')).toBe(true);
});
test('a late answer after going back in onboarding changes nothing', async () => {
  const answer = slowly();
  const chosen = await startNew();
  await press(useMine);
  await act(async () => router.back());
  await answer(inTultitlan);
  expect(has('Get Started')).toBe(true);
  expect(chosen()).toBeUndefined();
});
test('the first screen opens Discover, and only the area is stored and sent', async () => {
  // The stored area is no longer offered, so Discover asks for one.
  const storage = memory({ 'selected-area': 'gone' });
  const preference = createAreaPreference(storage);
  await preference.hydrate();
  await renderApp({ stores: { preference } });
  await buttonAppears(useMine);
  await press(useMine);
  await buttonAppears('Change area, currently tultitlan');
  await preference.settled();
  expect([...storage.values]).toEqual([['selected-area', 'tultitlan']]);
  const sent = JSON.stringify(
    [getAreas, getDiscoveryContext, getDiscoveryEvents].map(
      (request) => jest.mocked(request).mock.calls,
    ),
  );
  expect(sent).toContain('tultitlan');
  expect(sent).not.toMatch(/19\.6|99\.1/);
});
test('without the list of areas there is nothing to find', async () => {
  jest
    .mocked(getAreas)
    .mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'No connection'));
  const preference = createAreaPreference(memory());
  await preference.hydrate();
  await renderApp({ stores: { preference } });
  await appears('No connection');
  expect(has(useMine)).toBe(false);
  await press('Try loading areas again');
  await buttonAppears(useMine);
});
test('the sheet closes also when the stored area was read again meanwhile', async () => {
  const storage = memory({ 'selected-area': 'coacalco' });
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const preference = createAreaPreference(storage);
  await preference.hydrate();
  const answer = slowly();
  await renderApp({
    routes: { '(tabs)/settings': SettingsRoute },
    initialUrl: '/settings',
    stores: { preference },
  });
  await buttonAppears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  await buttonAppears(useMine);
  await press(useMine);
  // Its button is on the sheet, and on Settings behind it.
  await act(async () => preference.retry());
  await answer(inTultitlan);
  expect(has('Close area selection')).toBe(false);
  expect(has('Location, tultitlan')).toBe(true);
});
// React Native announces a changed notice by itself only on Android.
test('an iPhone’s screen reader hears each message', async () => {
  const say = jest
    .mocked(AccessibilityInfo.announceForAccessibility)
    .mockClear();
  locate.mockResolvedValue({ status: 'denied' });
  await startNew();
  expect(say).not.toHaveBeenCalled();
  await press(useMine);
  expect(say.mock.calls).toEqual([[notAllowed]]);
  const answer = slowly();
  await press(useMine);
  await answer({ status: 'denied' });
  expect(say).toHaveBeenCalledTimes(2);
});
test.each([
  ['ios', 1],
  ['android', 0],
] as const)('on %s, a message is announced %d times', async (os, times) => {
  const platform = jest.replaceProperty(Platform, 'OS', os);
  const say = jest
    .mocked(AccessibilityInfo.announceForAccessibility)
    .mockClear();
  const drawn = () => (
    <MyLocation
      finding={false}
      result={{ status: 'denied' }}
      find={() => {}}
      onExplore={() => {}}
    />
  );
  const view = await render(drawn());
  await view.rerender(drawn());
  expect(say).toHaveBeenCalledTimes(times);
  platform.restore();
});
