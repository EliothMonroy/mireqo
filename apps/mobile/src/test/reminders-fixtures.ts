import { createReminders, type ReminderPermission } from '../data/reminders';
import type { SavedStore } from '../data/saved-store';
import { createSavedStore } from '../data/saved-store';
import type { ScheduledReminder } from '../domain/reminders';

/** A phone's notifications, kept in memory. */
export function fakeScheduler(start: ReminderPermission = 'granted') {
  const phone = {
    permission: start,
    // What the person answers when asked.
    answer: 'granted' as ReminderPermission,
    reminders: new Map<string, ScheduledReminder>(),
  };
  const scheduler = {
    permission: jest.fn(async () => phone.permission),
    requestPermission: jest.fn(async () => (phone.permission = phone.answer)),
    scheduled: jest.fn(async () => [...phone.reminders.values()]),
    schedule: jest.fn(async (reminder: ScheduledReminder) => {
      phone.reminders.set(reminder.id, reminder);
    }),
    cancel: jest.fn(async (id: string) => {
      phone.reminders.delete(id);
    }),
    openSettings: jest.fn(async () => {}),
  };
  return { phone, scheduler };
}

/** Lets the promises already under way finish. */
export const tick = () =>
  new Promise<void>((done) => setImmediate(() => done()));

export const emptyKeyValues = () => ({
  initialize: async () => {},
  read: async (): Promise<string | null> => null,
  write: async () => {},
});

/** Reminders for screens whose tests are about something else. */
export function testReminders(
  saved: SavedStore = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  }),
) {
  return createReminders(emptyKeyValues(), saved, fakeScheduler().scheduler);
}
