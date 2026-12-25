import type { AreaPreferenceStorage } from './area-preference';
import { sqlitePreferences } from './preference-sqlite';

export function sqliteAreaStorage(
  preferences = sqlitePreferences(),
): AreaPreferenceStorage {
  return {
    initialize: () => preferences.initialize(),
    read: () => preferences.read('selected-area'),
    write: (areaId) => preferences.write('selected-area', areaId),
  };
}
