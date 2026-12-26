import { createContext, useContext, useSyncExternalStore } from 'react';
import type { AppearancePreference } from './appearance';
export const AppearanceContext = createContext<AppearancePreference | null>(
  null,
);
export function useAppearance() {
  const store = useContext(AppearanceContext);
  if (!store) throw new Error('Appearance provider is missing');
  const { hydrating, error } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  return {
    choice: store.choice(),
    choose: store.choose,
    hydrating,
    problem: error
      ? {
          message: error,
          label: store.restored() ? 'Retry saving' : 'Retry loading',
          onPress: store.retry,
        }
      : null,
  };
}
