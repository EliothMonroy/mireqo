/* global jest */
const { configure } = require('@testing-library/react-native');

// The defaults (1 s here, 5 s for each test in jest.config.cjs) expired on correct
// code while other builds kept the machine busy, and each failure cost another
// full run. A passing test still ends as soon as its condition holds.
configure({ asyncUtilTimeout: 5_000 });

// The phone's notifications are native code. Here there is a phone that allows
// them and keeps what is scheduled; tests replace what they are about.
jest.mock('expo-notifications', () => {
  const granted = { granted: true, status: 'granted' };
  return {
    AndroidImportance: { DEFAULT: 5 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => granted),
    requestPermissionsAsync: jest.fn(async () => granted),
    getAllScheduledNotificationsAsync: jest.fn(async () => []),
    scheduleNotificationAsync: jest.fn(async ({ identifier }) => identifier),
    cancelScheduledNotificationAsync: jest.fn(async () => {}),
    useLastNotificationResponse: jest.fn(() => null),
    clearLastNotificationResponse: jest.fn(),
  };
});

// The real one takes Jest for Expo Go and warns that it does nothing there.
jest.mock('expo-splash-screen', () => ({
  setOptions: jest.fn(),
  preventAutoHideAsync: jest.fn(async () => true),
  hide: jest.fn(),
}));
