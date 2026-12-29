import { act } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import NotFoundRoute from '../app/+not-found';
import OnboardingStack from '../app/onboarding/_layout';
import WelcomeRoute from '../app/onboarding/index';
import AreaRoute from '../app/onboarding/area';
import OnboardingInterestsRoute from '../app/onboarding/interests';
import { createLaunch, RootNavigator } from '../bootstrap/RootNavigator';
import { createAreaPreference } from '../data/area-preference';
import {
  answerCatalog,
  appears,
  check,
  has,
  press,
  renderApp,
} from './app-harness';
import { areas } from './discovery-fixtures';
import { memory } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');
// Jest knows nothing of app.json, where the router's own options are.
jest.mock('expo-constants', () => {
  const { expo } = jest.requireActual('../../app.json');
  const [, router] = expo.plugins.find(
    ([name]: string[]) => name === 'expo-router',
  );
  const { default: constants } = jest.requireActual('expo-constants');
  return {
    __esModule: true,
    default: Object.create(constants, {
      expoConfig: { value: { extra: { router } } },
    }),
  };
});

beforeEach(answerCatalog);
const title = 'This link doesn’t work';
const welcome = 'Discover something to do';
const discover = 'A little closer to what’s on.';
const open = (url: string) =>
  act(async () => router.push(url as Parameters<typeof router.push>[0]));

// A link from outside, as the phone hands it to the open app. The router then
// reuses an open page instead of adding a second one, unlike `router.push`.
let handOver: (event: { url: string }) => void = () => {};
beforeEach(() => {
  jest.spyOn(Linking, 'addEventListener').mockImplementation((_, listener) => {
    handOver = listener as typeof handOver;
    return { remove: () => {} } as ReturnType<typeof Linking.addEventListener>;
  });
});
const link = (url: string) => act(async () => handOver({ url }));

async function start(initialUrl: string, areaId: string | null = 'coacalco') {
  const preference = createAreaPreference(
    memory(areaId ? { 'selected-area': areaId } : {}),
  );
  await preference.hydrate();
  await renderApp({
    routes: {
      '+not-found': NotFoundRoute,
      '(tabs)/saved': () => <Text>Saved route</Text>,
      '(tabs)/(discover)/events': () => <Text>Events route</Text>,
      'onboarding/_layout': OnboardingStack,
      'onboarding/index': WelcomeRoute,
      'onboarding/area': AreaRoute,
      'onboarding/interests': OnboardingInterestsRoute,
      interests: () => null,
      about: () => null,
      event: () => <Text>Event route</Text>,
    },
    initialUrl,
    root: <RootNavigator launch={createLaunch()} />,
    stores: { preference },
  });
}

test.each(['/nowhere', '/events/2024/old', '/onboarding/nowhere', '/_sitemap'])(
  'a start with %s shows the page, which leads to Discover',
  async (url) => {
    await start(url);
    await appears(title);
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
    await press('Go to Discover');
    await appears(discover);
    expect(screen.queryByText(title)).toBeNull();
    expect(router.canGoBack()).toBe(false);
  },
);
test.each([
  ['Saved', '/saved', 'Saved route'],
  ['a list', '/events', 'Events route'],
])('Back from the page returns to %s', async (_, url, text) => {
  await start(url);
  await open('/nowhere');
  await appears(title);
  await act(async () => router.back());
  await appears(text);
  expect(screen.queryByText(title)).toBeNull();
});
test.each(['/', '/saved', '/event?id=one'])(
  'with %s open, the button shows Discover with nothing behind it',
  async (url) => {
    await start(url);
    await open('/nowhere');
    await open('/nowhere/else');
    await press('Go to Discover');
    await appears(discover);
    expect(screen.queryByText(title)).toBeNull();
    expect(router.canGoBack()).toBe(false);
  },
);
test('with a list open over Discover, the button closes the list too', async () => {
  await start('/');
  await open('/events');
  await open('/nowhere');
  await press('Go to Discover');
  await appears(discover);
  expect(screen.queryByText('Events route')).toBeNull();
  expect(router.canGoBack()).toBe(false);
});
test('a new person continues to Welcome', async () => {
  await start('/nowhere', null);
  await appears(title);
  expect(has('Go to Discover')).toBe(false);
  await press('Continue');
  await appears(welcome);
  expect(screen.queryByText(title)).toBeNull();
  expect(router.canGoBack()).toBe(false);
});
test('during onboarding, the button returns to the open step', async () => {
  await start('/', null);
  await press('Get Started');
  await appears('coacalco');
  await press(`Choose ${areas[0]!.name}, ${areas[0]!.administrativeContext}`);
  await check('Art');
  await open('/nowhere');
  await appears(title);
  await press('Continue');
  await appears('What are you into?');
  expect(screen.getByRole('checkbox', { name: 'Art' })).toBeChecked();
});
test('after two broken links from outside, one Back returns to Saved', async () => {
  await start('/saved');
  await link('mireqo:///nowhere?id=one');
  await appears(title);
  await link('mireqo:///saved/caf%C3%A9/');
  await appears(title);
  await act(async () => router.back());
  await appears('Saved route');
  expect(screen.queryByText(title)).toBeNull();
});
test('after two broken links from outside, one Continue returns to the open step', async () => {
  await start('/', null);
  await press('Get Started');
  await appears('coacalco');
  await link('mireqo:///nowhere');
  await link('mireqo:///_sitemap');
  await appears(title);
  await press('Continue');
  await appears('coacalco');
  expect(screen.queryByText(title)).toBeNull();
});
