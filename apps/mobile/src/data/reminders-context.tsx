import { createContext, useContext, useSyncExternalStore } from 'react';
import { isReminderTime } from '../domain/reminders';
import type { Reminders } from './reminders';
export const RemindersContext = createContext<Reminders | null>(null);
export function useReminders() {
  const store = useContext(RemindersContext);
  if (!store) throw new Error('Reminders provider is missing');
  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  return {
    ...state,
    on: isReminderTime(state.choice),
    // Saving or loading the choice failed.
    problem: state.error
      ? {
          message: state.error,
          label: state.restored ? 'Retry saving' : 'Retry loading',
          onPress: store.retry,
        }
      : null,
    settingsProblem:
      state.settingsFailed && state.permission === 'denied'
        ? 'Your phone’s settings could not be opened. Open them yourself and allow notifications for Mireqo.'
        : null,
    choose: store.choose,
    turnOn: store.turnOn,
    retryScheduling: store.retryScheduling,
    openSettings: store.openSettings,
  };
}
