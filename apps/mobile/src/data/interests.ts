import type { DiscoveryCategory } from '@mireqo/contracts';
import { inCatalogOrder } from '../domain/discovery-filters';
import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';

export function parseInterests(value: string | null): DiscoveryCategory[] {
  let stored: unknown;
  try {
    stored = JSON.parse(value ?? '[]');
  } catch {
    return [];
  }
  return Array.isArray(stored) ? inCatalogOrder(stored) : [];
}

export function createInterests(storage: PreferenceStorage) {
  const list = createPreferenceList(storage, {
    key: 'interests',
    parse: parseInterests,
    saveError:
      'Your interests could not be saved for next time. They still apply now.',
    restoreError:
      'Your interests could not be restored. New choices apply while the app is open.',
  });
  return {
    ...list,
    toggle(id: DiscoveryCategory) {
      // What the tap meant is decided now, not when it is replayed after loading.
      const choose = !list.getSnapshot().items.includes(id);
      list.change((items) =>
        choose
          ? inCatalogOrder([...items, id])
          : items.filter((item) => item !== id),
      );
    },
  };
}
export type Interests = ReturnType<typeof createInterests>;
