import { createContext, useContext, useSyncExternalStore } from 'react';
import type { RecentSearches } from './recent-searches';
export const RecentSearchesContext = createContext<RecentSearches | null>(null);
export function useRecentSearches() {
  const store = useContext(RecentSearchesContext);
  if (!store) throw new Error('Recent searches provider is missing');
  return {
    ...useSyncExternalStore(
      store.subscribe,
      store.getSnapshot,
      store.getSnapshot,
    ),
    store,
  };
}
