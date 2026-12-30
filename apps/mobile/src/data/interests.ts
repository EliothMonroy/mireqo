import type { DiscoveryCategory } from '@mireqo/contracts';
import { inCatalogOrder } from '../domain/discovery-filters';
import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';
import { t } from '../text';

export function createInterests(storage: PreferenceStorage) {
  const list = createPreferenceList(storage, {
    key: 'interests',
    parse: inCatalogOrder,
    saveError: t.problems.interestsNotSaved,
    restoreError: t.problems.interestsNotRestored,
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
