import {
  getCurrentPositionAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';
import { Platform } from 'react-native';
import { locateDevice } from './device-location';
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, High: 4 },
  getCurrentPositionAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
}));
const ask = jest.mocked(requestForegroundPermissionsAsync);
const position = jest.mocked(getCurrentPositionAsync);
const permission = (granted: boolean, canAskAgain = true) =>
  ask.mockResolvedValue({ granted, canAskAgain } as Awaited<
    ReturnType<typeof ask>
  >);
const coords = { latitude: 19.4, longitude: -99.1, accuracy: 30 };

beforeEach(() => {
  jest.useFakeTimers();
  position.mockReset();
  permission(true);
});
afterEach(() => jest.useRealTimers());

test('a permitted lookup answers with the place', async () => {
  position.mockResolvedValue({ coords } as Awaited<
    ReturnType<typeof position>
  >);
  expect(await locateDevice()).toEqual({ status: 'found', place: coords });
  expect(jest.getTimerCount()).toBe(0);
});
test.each([
  [true, 'denied'],
  [false, 'blocked'],
])(
  'without permission it does not look (can ask again: %s)',
  async (canAskAgain, status) => {
    permission(false, canAskAgain);
    expect(await locateDevice()).toEqual({ status });
    expect(position).not.toHaveBeenCalled();
  },
);
test('a phone that cannot tell its place is no crash', async () => {
  position.mockRejectedValue(new Error('Location services are disabled'));
  expect(await locateDevice()).toEqual({ status: 'unavailable' });
  ask.mockRejectedValue(new Error('no permission screen'));
  expect(await locateDevice()).toEqual({ status: 'unavailable' });
});
test('a phone that never answers is given up after ten seconds', async () => {
  position.mockReturnValue(new Promise(() => {}));
  const answer = jest.fn();
  void locateDevice().then(answer);
  await jest.advanceTimersByTimeAsync(9_900);
  expect(answer).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(200);
  expect(answer).toHaveBeenCalledWith({ status: 'unavailable' });
});
test('the time spent on the permission question does not count', async () => {
  let allow = () => {};
  ask.mockReturnValue(
    new Promise((resolve) => {
      allow = () =>
        resolve({ granted: true } as Awaited<ReturnType<typeof ask>>);
    }),
  );
  position.mockResolvedValue({ coords } as Awaited<
    ReturnType<typeof position>
  >);
  const answer = locateDevice();
  await jest.advanceTimersByTimeAsync(60_000);
  allow();
  expect(await answer).toMatchObject({ status: 'found' });
});
// With less, Android asks only Wi-Fi and cell towers, which can be turned off.
test.each([
  ['android', 4],
  ['ios', 3],
] as const)('on %s it asks for accuracy %i', async (os, accuracy) => {
  const platform = jest.replaceProperty(Platform, 'OS', os);
  position.mockResolvedValue({ coords } as Awaited<
    ReturnType<typeof position>
  >);
  await locateDevice();
  // Android's own question about its settings must not appear.
  expect(position).toHaveBeenCalledWith({
    accuracy,
    mayShowUserSettingsDialog: false,
  });
  platform.restore();
});
