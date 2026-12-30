import { createContext, useContext, useSyncExternalStore } from 'react';
import { isReminderTime } from '../domain/reminders';
import type { Reminders } from './reminders';
import { t } from '../text';
export const RemindersContext = createContext<Reminders | null>(null);
export function useReminders() {
  const store = useContext(RemindersContext);
  if (!store) throw new Error('Reminders provider is missing');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return {
    ...state,
    on: isReminderTime(state.choice),
    // Saving or loading the choice failed.
    problem: store.problem(),
    settingsProblem:
      state.settingsFailed && state.permission === 'denied'
        ? t.reminders.settingsFailed
        : null,
    choose: store.choose,
    turnOn: store.turnOn,
    retryScheduling: store.retryScheduling,
    openSettings: store.openSettings,
  };
}
