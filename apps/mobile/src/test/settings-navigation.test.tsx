import { act, fireEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import SettingsRoute from '../app/(tabs)/settings';
import AboutRoute from '../app/about';
import { AppearanceGate } from '../bootstrap/AppearanceGate';
import { createAppearance } from '../data/appearance';
import { createAreaPreference } from '../data/area-preference';
import { CatalogError, getAreas } from '../data/catalog';
import {
  answerCatalog,
  appears,
  buttonAppears,
  press,
  renderApp,
} from './app-harness';
import { areas } from './discovery-fixtures';
import { memory } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');

const second = areas[1]!;
const chooseSecond = `Choose ${second.name}, ${second.administrativeContext}`;
beforeEach(answerCatalog);

async function app(
  initialUrl: string,
  areaId: string | null = 'coacalco',
  areaStorage: { read?: jest.Mock; write?: jest.Mock } = {},
) {
  const preference = createAreaPreference({
    ...memory(areaId === null ? {} : { 'selected-area': areaId }),
    ...areaStorage,
  });
  await preference.hydrate();
  const appearance = createAppearance(memory());
  await renderApp({
    routes: { '(tabs)/settings': SettingsRoute, about: AboutRoute },
    initialUrl,
    root: (
      <AppearanceGate>
        <Stack screenOptions={{ headerShown: false }} />
      </AppearanceGate>
    ),
    stores: { preference, appearance },
  });
  // The app opens once the appearance has been read.
  await act(() => appearance.hydrate());
}

test('About opens from the Settings tab and returns to it', async () => {
  await app('/');
  await appears('A little closer to what’s on.');
  await act(async () => {
    fireEvent.press(screen.getByText('Settings'));
  });
  await press('About Mireqo');
  await appears('Privacy');
  await act(async () => router.back());
  await buttonAppears('About Mireqo');
  expect(screen.queryByText('Privacy')).toBeNull();
});
test('Settings works without an area, and the selector can be closed', async () => {
  await app('/settings', null);
  await buttonAppears('Location, Choose an area');
  await press('Location, Choose an area');
  await press('Close area selection');
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeNull();
});
test('a chosen area that cannot be loaded is not reported as missing', async () => {
  jest
    .mocked(getAreas)
    .mockRejectedValue(new CatalogError('UNAVAILABLE', 'No connection'));
  await app('/settings');
  await buttonAppears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  await appears('No connection');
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
  await buttonAppears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  await press(chooseSecond);
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeTruthy();
  await press('Close area selection');
  await press('Retry local preferences');
  await buttonAppears('Location, coacalco');
  await press('Location, coacalco');
  await press(chooseSecond);
  await buttonAppears(`Location, ${second.name}`);
  await appears(
    'Your area changed, but could not be saved for next time. Retry saving.',
  );
  await press('Retry local preferences');
  expect(write.mock.calls).toEqual([
    ['selected-area', second.id],
    ['selected-area', second.id],
  ]);
  expect(screen.queryByText(/could not be saved/)).toBeNull();
});
test('About opened directly goes to Settings when done', async () => {
  await app('/about');
  await appears('Privacy');
  await press('Done');
  await buttonAppears('About Mireqo');
});

test('an area chosen while the stored one is read again is not lost silently', async () => {
  let answer!: (areaId: string) => void;
  const read = jest
    .fn()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockImplementation(() => new Promise((done) => (answer = done)));
  await app('/settings', null, { read });
  await buttonAppears('Location, Could not be loaded');
  await press('Location, Could not be loaded');
  // The last one is on the sheet; the first is on Settings, under it.
  await act(async () => {
    fireEvent.press(
      screen
        .getAllByRole('button', { name: 'Retry local preferences' })
        .at(-1)!,
    );
  });
  await press(chooseSecond);
  // The choice cannot be kept yet, so the sheet stays and shows that it loads.
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeTruthy();
  expect(screen.getByLabelText('Loading supported areas')).toBeTruthy();
  await act(async () => answer('coacalco'));
  await press(chooseSecond);
  await buttonAppears(`Location, ${second.name}`);
});
