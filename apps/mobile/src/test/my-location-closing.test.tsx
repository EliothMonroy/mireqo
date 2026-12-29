import { act } from '@testing-library/react-native';
import SettingsRoute from '../app/(tabs)/settings';
import { locateDevice, type DeviceLocation } from '../data/device-location';
import {
  answerCatalog,
  buttonAppears,
  has,
  press,
  renderApp,
} from './app-harness';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');
jest.mock('../data/device-location');
// React Native's own sheet: on an iPhone its content stays until it has slid
// away, which never ends here. Jest's replacement removes it at once.
jest.mock('react-native/Libraries/Modal/Modal', () =>
  jest.requireActual('react-native/Libraries/Modal/Modal'),
);

test('an answer while the closed sheet slides away changes nothing', async () => {
  answerCatalog();
  let answer = (_: DeviceLocation) => {};
  jest.mocked(locateDevice).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  await renderApp({
    routes: { '(tabs)/settings': SettingsRoute },
    initialUrl: '/settings',
  });
  await buttonAppears('Location, coacalco');
  await press('Location, coacalco');
  await buttonAppears('Use My Location');
  await press('Use My Location');
  expect(has('Finding your area…')).toBe(true);
  await press('Close area selection');
  // The sheet is still there, ready to be opened again.
  expect(has('Use My Location')).toBe(true);
  await act(async () =>
    answer({
      status: 'found',
      place: { latitude: 19.6451, longitude: -99.1693, accuracy: 20 },
    }),
  );
  expect(has('Location, coacalco')).toBe(true);
  expect(has('Location, tultitlan')).toBe(false);
});
