import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';

// A list of at most one, to share the loading and writing of stored lists.
export function createAreaPreference(storage: PreferenceStorage) {
  const list = createPreferenceList<string>(
    {
      ...storage,
      // Phones hold the area as plain text, not as a JSON list.
      async read(key) {
        const areaId = await storage.read(key);
        return areaId === null ? null : JSON.stringify([areaId]);
      },
      write: (key, value) => storage.write(key, JSON.parse(value)[0]),
    },
    {
      key: 'selected-area',
      parse: (stored) => stored as string[],
      saveError:
        'Your area changed, but could not be saved for next time. Retry saving.',
      restoreError:
        'Your area could not be restored. Try again to open local preferences.',
    },
  );
  return {
    ...list,
    // Not kept for later: the stored area decides what is shown first.
    select(areaId: string) {
      if (list.restored()) list.change(() => [areaId]);
    },
  };
}
export type AreaPreference = ReturnType<typeof createAreaPreference>;
