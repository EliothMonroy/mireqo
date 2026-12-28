import {
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Linking } from 'react-native';
import { phoneReminderScheduler } from './reminder-notifications';

test('reminders are also shown while Mireqo is open', async () => {
  phoneReminderScheduler();
  const [handler] = jest.mocked(setNotificationHandler).mock.calls[0]!;
  await expect(handler!.handleNotification({} as never)).resolves.toMatchObject(
    { shouldShowBanner: true, shouldShowList: true },
  );
});

test('the Android channel exists before the phone is asked', async () => {
  const order: string[] = [];
  jest.mocked(setNotificationChannelAsync).mockImplementationOnce(async () => {
    order.push('channel');
    return null;
  });
  jest.mocked(requestPermissionsAsync).mockImplementationOnce(async () => {
    order.push('ask');
    return { granted: false, canAskAgain: false } as never;
  });
  await expect(phoneReminderScheduler().requestPermission()).resolves.toBe(
    'denied',
  );
  expect(order).toEqual(['channel', 'ask']);
});

test('a phone that would still ask is told apart from a refusal', async () => {
  // Android's answer before it has ever asked, and after a lasting refusal.
  for (const [canAskAgain, permission] of [
    [true, 'askable'],
    [false, 'denied'],
  ] as const) {
    jest.mocked(getPermissionsAsync).mockResolvedValueOnce({
      granted: false,
      status: 'denied',
      canAskAgain,
    } as never);
    await expect(phoneReminderScheduler().permission()).resolves.toBe(
      permission,
    );
  }
});

test("iPhone settings open at Mireqo's notifications", async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true);
  await phoneReminderScheduler().openSettings();
  expect(open).toHaveBeenCalledWith('app-settings:notifications');
});
