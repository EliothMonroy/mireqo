import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Interests } from './interests';
export const InterestsContext = createContext<Interests | null>(null);
export function useInterests() {
  const store = useContext(InterestsContext);
  if (!store) throw new Error('Interests provider is missing');
  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  return {
    ...state,
    store,
    // What went wrong and its retry, for every screen that shows interests.
    problem: state.error
      ? {
          message: state.error,
          label: store.restored() ? 'Retry saving' : 'Retry loading',
          onPress: store.retry,
        }
      : null,
  };
}
