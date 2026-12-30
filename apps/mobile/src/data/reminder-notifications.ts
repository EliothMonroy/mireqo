// The only module that talks to the phone's notifications. Reminders are
// scheduled on the phone: no push token or server is ever involved.
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  useLastNotificationResponse,
} from 'expo-notifications';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';
import { reminderPrefix } from '../domain/reminders';
import { validEventId } from '../domain/saved-event';
import type { ReminderPermission, ReminderScheduler } from './reminders';
import { t } from '../text';

const channelId = 'event-reminders';
// Does nothing on iOS. Android 13 asks for permission only once one exists.
const createChannel = () =>
  setNotificationChannelAsync(channelId, {
    name: t.reminders.title,
    importance: AndroidImportance.DEFAULT,
  });
// Android reports "denied" also when it has never asked.
const permissionOf = ({
  granted,
  canAskAgain,
}: Awaited<ReturnType<typeof getPermissionsAsync>>): ReminderPermission =>
  granted ? 'granted' : canAskAgain ? 'askable' : 'denied';

export function phoneReminderScheduler(): ReminderScheduler {
  // Reminders are also shown while Mireqo is open.
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  return {
    permission: async () => permissionOf(await getPermissionsAsync()),
    async requestPermission() {
      await createChannel();
      return permissionOf(
        await requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        }),
      );
    },
    async scheduled() {
      return (await getAllScheduledNotificationsAsync()).map(
        ({ identifier, content }) => ({
          id: identifier,
          title: content.title ?? '',
          body: content.body ?? '',
          at: String(content.data?.at),
        }),
      );
    },
    async schedule({ id, title, body, at }) {
      await createChannel();
      await scheduleNotificationAsync({
        identifier: id,
        // iOS does not report a scheduled date back, so it travels as data.
        content: { title, body, data: { at }, sound: 'default' },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: Date.parse(at),
          channelId,
        },
      });
    },
    cancel: cancelScheduledNotificationAsync,
    async openSettings() {
      // UIApplication.openNotificationSettingsURLString: Mireqo's notifications.
      if (Platform.OS === 'ios')
        await Linking.openURL('app-settings:notifications');
      else await Linking.openSettings();
    },
  };
}

// Taps already acted on, should the phone hand one over again.
const opened = new Set<string>();

/** Calls `open` once for each tapped reminder, however the app was started. */
export function useReminderTap(open: (eventId: string) => void) {
  const response = useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    // So that it is not acted on again after a JavaScript reload.
    clearLastNotificationResponse();
    const { actionIdentifier, notification } = response;
    const { identifier } = notification.request;
    if (
      actionIdentifier !== DEFAULT_ACTION_IDENTIFIER ||
      !identifier.startsWith(reminderPrefix)
    )
      return;
    const key = `${identifier} ${notification.date}`;
    if (opened.has(key)) return;
    opened.add(key);
    const eventId = identifier.slice(reminderPrefix.length);
    if (validEventId(eventId)) open(eventId);
  }, [response, open]);
}
