import { createContext, useContext, useSyncExternalStore } from 'react';
import type { AreaPreference } from './area-preference';
export const AreaPreferenceContext = createContext<AreaPreference | null>(null);
export function useAreaPreference() {
  const store = useContext(AreaPreferenceContext);
  if (!store) throw new Error('Area preferences provider is missing');
  const { items, hydrating, error } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  return {
    areaId: items[0] ?? null,
    hydrating,
    error,
    selectArea: store.select,
    retry: store.retry,
  };
}
