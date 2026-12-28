import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import EventRoute from '../app/event';
import OnboardingStack from '../app/onboarding/_layout';
import WelcomeRoute from '../app/onboarding/index';
import AreaRoute from '../app/onboarding/area';
import OnboardingInterestsRoute from '../app/onboarding/interests';
import { createLaunch, RootNavigator } from '../bootstrap/RootNavigator';
import { createAreaPreference } from '../data/area-preference';
import { CatalogError, getAreas } from '../data/catalog';
import { createInterests } from '../data/interests';
import { answerCatalog, appears, check, press, renderApp } from './app-harness';
import { areas } from './discovery-fixtures';
import { memory } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');
jest.mock('../features/event-details/EventDetailsScreen');

beforeEach(answerCatalog);

// What the phone keeps, which outlives the app as it does across a restart.
function phone(areaId: string | null = null) {
  const data = { areaId, interests: null as string | null };
  return {
    data,
    read: jest.fn(async () => data.areaId),
    write: jest.fn(async (_: string, id: string) => {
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
    ...memory(),
    read: device.read,
    write: device.write,
  });
  const interests = createInterests({
    ...memory(),
    read: async () => device.data.interests,
    write: async (_, value) => {
      device.data.interests = value;
    },
  });
  await interests.hydrate();
  const app = await renderApp({
    routes: {
      '(tabs)/(discover)/events': () => <Text>Events route</Text>,
      'onboarding/_layout': OnboardingStack,
      'onboarding/index': WelcomeRoute,
      'onboarding/area': AreaRoute,
      'onboarding/interests': OnboardingInterestsRoute,
      interests: () => <Text>Interests route</Text>,
      about: () => <Text>About route</Text>,
      event: EventRoute,
    },
    initialUrl: url,
    root: <RootNavigator launch={launch ?? undefined} />,
    stores: { preference, interests },
  });
  // Nothing is drawn until the stored area has been read.
  const early =
    screen.queryByText(welcome) ??
    screen.queryByText(discover) ??
    screen.queryByText('Saved');
  await act(() => preference.hydrate());
  return { app, early, preference, launch: launch! };
}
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
  await appears(welcome);
  expect(screen.getByRole('header', { name: welcome })).toBeTruthy();
  expect(tabsShown()).toBe(false);
  expect(router.canGoBack()).toBe(false);
  await press('Get Started');
  await appears(areaTitle);
  await appears('A first look at Mireqo');
  expect(tabsShown()).toBe(false);
  await press(choose(1));
  await appears(interestsTitle);
  expect(tabsShown()).toBe(false);
  expect(device.data.areaId).toBe('tultitlan');
  expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
  await check('Art');
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  await press('Continue');
  await appears(discover);
  await appears(/Event in tultitlan/);
  await appears(/art pick/);
  expect(tabsShown()).toBe(true);
  expect(screen.queryByText(interestsTitle)).toBeNull();
  expect(router.canGoBack()).toBe(false);
  expect(launch.read()).toBe(false);
});
test('Back goes to the previous step and keeps what was chosen', async () => {
  await start(phone());
  await press('Get Started');
  await press(choose(0));
  await appears(interestsTitle);
  await check('Music');
  await back();
  await appears(areaTitle);
  expect(screen.getByRole('button', { name: choose(0) })).toBeSelected();
  await back();
  await appears(welcome);
  expect(router.canGoBack()).toBe(false);
  await press('Get Started');
  await press(choose(0));
  await appears(interestsTitle);
  expect(screen.getByRole('checkbox', { name: 'Music' })).toBeChecked();
});
test('interests can be skipped', async () => {
  const device = phone();
  await start(device);
  await press('Get Started');
  await press(choose(0));
  await press('Skip');
  await appears(discover);
  expect(device.data.interests).toBeNull();
  expect(router.canGoBack()).toBe(false);
});
test('closing before an area is chosen starts at Welcome again', async () => {
  const device = phone();
  const first = await start(device);
  await press('Get Started');
  await appears(areaTitle);
  first.app.unmount();
  await start(device);
  await appears(welcome);
});
test('closing after an area is chosen opens Discover next time', async () => {
  const device = phone();
  const first = await start(device);
  await press('Get Started');
  await press(choose(0));
  await appears(interestsTitle);
  first.app.unmount();
  await start(device);
  await appears(discover);
  expect(screen.queryByText(welcome)).toBeNull();
});
test('a person with a stored area opens Discover', async () => {
  const device = phone('coacalco');
  const { early } = await start(device);
  expect(early).toBeNull();
  await appears(discover);
  expect(screen.queryByText(welcome)).toBeNull();
  expect(device.write).not.toHaveBeenCalled();
});
test('a person with a stored area is not asked for one while areas load', async () => {
  let finish = () => {};
  jest.mocked(getAreas).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => resolve({ items: areas });
    }),
  );
  await start(phone('coacalco'));
  expect(screen.getByLabelText('Restoring your area')).toBeTruthy();
  expect(screen.queryByText('Good things\nare close by.')).toBeNull();
  await act(async () => finish());
  await appears(discover);
});
test('onboarding addresses do not reopen it', async () => {
  await start(phone('coacalco'), { url: '/onboarding' });
  await appears(discover);
  expect(screen.queryByText(welcome)).toBeNull();
});
test.each(['/interests', '/about', '/events', '/onboarding'])(
  '%s before onboarding shows Welcome',
  async (url) => {
    await start(phone(), { url });
    await appears(welcome);
    expect(screen.queryByText(/route$/)).toBeNull();
    expect(tabsShown()).toBe(false);
  },
);
test('an event link opens before onboarding, and leaving shows Welcome', async () => {
  await start(phone(), { url: '/event?id=one' });
  await appears('Details of one');
  expect(screen.queryByText(welcome)).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByText('Details of one'));
  });
  await appears(welcome);
  expect(screen.queryByText('Details of one')).toBeNull();
  expect(router.canGoBack()).toBe(false);
});
test('an invalid event link also leads to Welcome', async () => {
  await start(phone(), { url: '/event?id=' });
  await press('Back to Discover');
  await appears(welcome);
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
    await appears('Good things\nare close by.');
    expect(screen.queryByText(welcome)).toBeNull();
    await press('Retry local preferences');
    await appears(expected);
    expect(tabsShown()).toBe(stored !== null);
  },
);
test('a failed save keeps the session and offers a retry on the last step', async () => {
  const device = phone();
  device.write.mockRejectedValueOnce(new Error('disk full'));
  const first = await start(device);
  await press('Get Started');
  await press(choose(0));
  await appears(interestsTitle);
  await appears(unsaved);
  await press('Skip');
  await appears(/Event in coacalco/);
  first.app.unmount();
  const second = await start(device);
  await appears(welcome);
  second.app.unmount();
  device.write.mockRejectedValueOnce(new Error('disk full'));
  await start(device);
  await press('Get Started');
  await press(choose(0));
  await appears(unsaved);
  await press('Retry local preferences');
  expect(screen.queryByText(unsaved)).toBeNull();
  expect(device.data.areaId).toBe('coacalco');
});
test('areas that fail to load can be retried on the area step', async () => {
  jest
    .mocked(getAreas)
    .mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'No connection'));
  await start(phone());
  await appears(welcome);
  await press('Get Started');
  await appears('No connection');
  await press('Try loading areas again');
  await appears('coacalco');
  await press(choose(0));
  await appears(interestsTitle);
});
test('a stored area that is no longer offered shows the selector', async () => {
  await start(phone('closed'));
  await appears('Good things\nare close by.');
  expect(screen.queryByText(welcome)).toBeNull();
  await press(choose(0));
  await appears(discover);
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
  await appears(interestsTitle);
  await back();
  await appears(areaTitle);
  await back();
  await appears(welcome);
  expect(router.canGoBack()).toBe(false);
});
test('an event link opened during onboarding returns to the same step', async () => {
  await start(phone());
  await press('Get Started');
  await press(choose(0));
  await appears(interestsTitle);
  await check('Art');
  await act(async () => router.push('/event?id=one'));
  await appears('Details of one');
  await act(async () => {
    fireEvent.press(screen.getByText('Details of one'));
  });
  await appears(interestsTitle);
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
  await appears(welcome);
  expect(tabsShown()).toBe(false);
});
