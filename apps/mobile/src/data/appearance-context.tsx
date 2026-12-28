import { createContext, useContext, useSyncExternalStore } from 'react';
import type { AppearancePreference } from './appearance';
export const AppearanceContext = createContext<AppearancePreference | null>(
  null,
);
export function useAppearance() {
  const store = useContext(AppearanceContext);
  if (!store) throw new Error('Appearance provider is missing');
  const { hydrating } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  return {
    choice: store.choice(),
    choose: store.choose,
    hydrating,
    problem: store.problem(),
  };
}
