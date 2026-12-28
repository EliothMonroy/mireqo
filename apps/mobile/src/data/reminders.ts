import {
  isReminderTime,
  planReminders,
  reminderLead,
  reminderPrefix,
  startingSoon,
  type ReminderChoice,
  type ReminderTime,
  type ScheduledReminder,
} from '../domain/reminders';
import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';
import { refreshSavedEvents } from './saved-refresh';
import type { SavedStore } from './saved-store';

// 'askable' means that the phone still shows its question when asked.
export type ReminderPermission = 'granted' | 'askable' | 'denied';
export interface ReminderScheduler {
  permission(): Promise<ReminderPermission>;
  requestPermission(): Promise<ReminderPermission>;
  scheduled(): Promise<ScheduledReminder[]>;
  schedule(reminder: ScheduledReminder): Promise<void>;
  cancel(id: string): Promise<void>;
  openSettings(): Promise<void>;
}

export function parseReminderChoice(value: string | null): ReminderChoice[] {
  let stored: unknown;
  try {
    stored = JSON.parse(value ?? '[]');
  } catch {
    return [];
  }
  const first: unknown = Array.isArray(stored) ? stored[0] : undefined;
  return first === 'off' || isReminderTime(first) ? [first] : [];
}

const hour = 3_600_000;

export function createReminders(
  storage: PreferenceStorage,
  saved: SavedStore,
  scheduler: ReminderScheduler,
  clock: () => number = Date.now,
) {
  // Stored as a list of one, to share the loading and writing of stored lists.
  const list = createPreferenceList(storage, {
    key: 'reminders',
    parse: parseReminderChoice,
    saveError:
      'Your reminder choice could not be saved for next time. It still applies now.',
    restoreError:
      'Your reminder choice could not be restored. A new choice applies while the app is open.',
  });
  let permission: ReminderPermission | null = null;
  let failed = false;
  let settingsFailed = false;
  // While the phone's question is open, there is no answer to report.
  let asking = false;
  const listeners = new Set<() => void>();
  function read() {
    const { items, hydrating, error } = list.getSnapshot();
    return {
      // Null: never chosen, or not known when `restored` is false.
      choice: items[0] ?? null,
      hydrating,
      error,
      restored: list.restored(),
      permission: asking ? null : permission,
      failed,
      settingsFailed,
    };
  }
  let state = read();
  function publish() {
    state = read();
    listeners.forEach((listener) => listener());
  }

  // An unread choice or unread saved events are unknown, not empty.
  const known = () =>
    (list.restored() || list.getSnapshot().items.length > 0) &&
    saved.getSnapshot().ready;
  const time = (): ReminderTime | null => {
    const choice = list.getSnapshot().items[0];
    return isReminderTime(choice) ? choice : null;
  };

  // Off removes every reminder, which needs no saved events.
  const applicable = () => known() || list.getSnapshot().items[0] === 'off';
  // Unlike events that are still loading, these need another try.
  const unloaded = () => {
    const { ready, error } = saved.getSnapshot();
    return !ready && error !== null;
  };

  async function pass() {
    let problem = false;
    const attempt = (work: Promise<void>) =>
      work.catch(() => {
        problem = true;
      });
    try {
      permission = await scheduler.permission();
      const scheduled = await scheduler.scheduled();
      // Turned on again meanwhile, without saved events: that change ran `sync`.
      if (!applicable()) return;
      // Read after waiting, so that the latest choice and events win.
      const { entries, unreadable } = saved.getSnapshot();
      const wanted = permission === 'granted' ? time() : null;
      // An event that could not be read is still saved: its reminder stays,
      // also while saving it again has not succeeded.
      const untouched = wanted ? unreadable : [];
      const changes = planReminders(
        Object.values(entries).filter(
          ({ event }) => !untouched.includes(event.id),
        ),
        wanted,
        clock(),
        scheduled.filter(
          ({ id }) =>
            !untouched.some((other) => id === `${reminderPrefix}${other}`),
        ),
      );
      for (const id of changes.cancel) await attempt(scheduler.cancel(id));
      for (const reminder of changes.schedule)
        if (Date.parse(reminder.at) - clock() >= reminderLead)
          await attempt(scheduler.schedule(reminder));
    } catch {
      problem = true;
    }
    failed = problem;
    publish();
  }
  let dirty = false;
  let running: Promise<void> | undefined;
  async function drain() {
    while (dirty) {
      dirty = false;
      await pass();
    }
    running = undefined;
  }
  // One run at a time; a change during a run causes one more.
  function sync() {
    if (!applicable()) {
      const stuck = time() !== null && unloaded();
      if (failed !== stuck) {
        failed = stuck;
        publish();
      }
      return Promise.resolve();
    }
    dirty = true;
    running ??= drain();
    return running;
  }

  let opened = false;
  let refreshedAt = -Infinity;
  // After the app opens, once the choice and the saved events have loaded.
  function refreshSoonEvents() {
    if (!opened || !known()) return;
    opened = false;
    if (!time() || clock() - refreshedAt < hour) return;
    const ids = startingSoon(
      Object.values(saved.getSnapshot().entries),
      clock(),
    );
    if (!ids.length) return;
    refreshedAt = clock();
    // Silent: a failure leaves the last-known information.
    void refreshSavedEvents(saved, ids).catch(() => {});
  }
  function changed() {
    void sync();
    refreshSoonEvents();
  }
  // Saved events that could not be loaded come first; loading them runs `sync`.
  function retryScheduling() {
    if (unloaded()) saved.retry();
    else void sync();
  }
  list.subscribe(() => {
    publish();
    changed();
  });
  saved.subscribe(changed);

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hydrate: list.hydrate,
    // At launch and on return to the app. Only reads the permission.
    open() {
      opened = true;
      if (unloaded()) saved.retry();
      changed();
    },
    choose: (choice: ReminderChoice) => list.change(() => [choice]),
    // Called only from a tap: the one place that asks for permission.
    async turnOn() {
      asking = true;
      list.change(([current]) => [isReminderTime(current) ? current : '1-day']);
      try {
        permission = await scheduler.requestPermission();
        asking = false;
        publish();
        await sync();
      } catch {
        asking = false;
        failed = true;
        publish();
      }
    },
    // Saves or loads the choice again after a failure.
    retry: list.retry,
    retryScheduling,
    async openSettings() {
      settingsFailed = false;
      publish();
      try {
        await scheduler.openSettings();
      } catch {
        settingsFailed = true;
        publish();
      }
    },
    settled: async () => {
      await list.settled();
      await running;
    },
  };
}
export type Reminders = ReturnType<typeof createReminders>;
