import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Interests } from './interests';
export const InterestsContext = createContext<Interests | null>(null);
export function useInterests() {
  const store = useContext(InterestsContext);
  if (!store) throw new Error('Interests provider is missing');
  return {
    ...useSyncExternalStore(store.subscribe, store.getSnapshot),
    store,
    problem: store.problem(),
  };
}
