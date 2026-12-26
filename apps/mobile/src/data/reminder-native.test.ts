// The real expo-notifications JavaScript over a fake of its native modules, so
// that what the library itself changes on the way out and back is covered.
import { act, renderHook } from '@testing-library/react-native';
import {
  phoneReminderScheduler,
  useReminderTap,
} from './reminder-notifications';

jest.unmock('expo-notifications');

type Request = {
  identifier: string;
  content: Record<string, unknown>;
  trigger: unknown;
};
let mockPlatform: 'android' | 'ios' = 'android';
const mockPending = new Map<string, Request>();
let mockResponse: unknown = null;

jest.mock('expo-notifications/build/NotificationScheduler', () => ({
  __esModule: true,
  default: {
    scheduleNotificationAsync: async (
      identifier: string,
      content: Record<string, unknown>,
      trigger: unknown,
    ) => {
      mockPending.set(identifier, { identifier, content, trigger });
      return identifier;
    },
    getAllScheduledNotificationsAsync: async () =>
      [...mockPending.values()].map(({ identifier, content, trigger }) => {
        const { data, ...rest } = content;
        return {
          identifier,
          trigger,
          // NotificationSerializer: Android sends data as JSON text, iOS as is.
          content:
            mockPlatform === 'android'
              ? { ...rest, dataString: JSON.stringify(data) }
              : { ...rest, data },
        };
      }),
    cancelScheduledNotificationAsync: async (identifier: string) => {
      mockPending.delete(identifier);
    },
  },
}));
jest.mock('expo-notifications/build/NotificationsEmitterModule', () => ({
  __esModule: true,
  default: {
    getLastNotificationResponse: () => mockResponse,
    clearLastNotificationResponse: () => {
      mockResponse = null;
    },
    addListener: () => {},
    removeListeners: () => {},
  },
}));

const reminder = {
  id: 'mireqo.reminder:demo:coacalco:01',
  title: 'Concierto “Ñandú”',
  body: 'Saturday, Jan 3 · 8:00 PM (Mexico City time) · Foro Sol',
  at: '2030-01-03T02:00:00.000Z',
};
beforeEach(() => {
  mockPending.clear();
  mockResponse = null;
});

test.each(['android', 'ios'] as const)(
  'a reminder reads back from %s exactly as it was scheduled',
  async (platform) => {
    mockPlatform = platform;
    const phone = phoneReminderScheduler();
    await phone.schedule(reminder);
    expect(mockPending.get(reminder.id)!.trigger).toEqual({
      type: 'date',
      timestamp: Date.parse(reminder.at),
      channelId: 'event-reminders',
    });
    await expect(phone.scheduled()).resolves.toEqual([reminder]);
    await phone.cancel(reminder.id);
    await expect(phone.scheduled()).resolves.toEqual([]);
  },
);

test('a tap kept by the phone is handled once by the real hook', async () => {
  mockResponse = {
    actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    notification: {
      date: 1,
      request: {
        identifier: reminder.id,
        content: { dataString: '{"at":"x"}' },
        trigger: null,
      },
    },
  };
  const open = jest.fn();
  const first = renderHook(() => useReminderTap(open));
  await act(async () => {});
  expect(open.mock.calls).toEqual([['demo:coacalco:01']]);
  expect(mockResponse).toBeNull();
  first.unmount();
  renderHook(() => useReminderTap(open));
  await act(async () => {});
  expect(open).toHaveBeenCalledTimes(1);
});
