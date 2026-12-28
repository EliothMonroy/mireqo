import { isValidSearchText } from '@mireqo/contracts';
import { addRecentSearch, removeRecentSearch } from '../domain/search-filters';
import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';

const KEY = 'recent-searches';

export function parseRecentSearches(stored: unknown[]): string[] {
  return stored
    .filter(
      (item): item is string =>
        typeof item === 'string' && isValidSearchText(item.trim()),
    )
    .reduceRight<string[]>(addRecentSearch, []);
}

export function createRecentSearches(storage: PreferenceStorage) {
  const list = createPreferenceList(storage, {
    key: KEY,
    parse: parseRecentSearches,
    saveError:
      'Your recent searches could not be saved for next time. Retry saving.',
    restoreError:
      'Your recent searches could not be restored. You can still search.',
  });
  return {
    ...list,
    add: (text: string) => list.change((items) => addRecentSearch(items, text)),
    remove: (text: string) =>
      list.change((items) => removeRecentSearch(items, text)),
    clear: () => list.change(() => []),
  };
}
export type RecentSearches = ReturnType<typeof createRecentSearches>;
