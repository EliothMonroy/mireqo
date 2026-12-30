import {
  createContext,
  useContext,
  useSyncExternalStore,
  useState,
  useLayoutEffect,
} from 'react';
import { AppState } from 'react-native';
import { temporalStatesHold, type EventSnapshot } from '../domain/saved-event';
import type { SavedStore } from './saved-store';
import { t } from '../text';
export const SavedContext = createContext<SavedStore | null>(null);
function useSavedStore() {
  const store = useContext(SavedContext);
  if (!store) throw new Error('Saved provider missing');
  return store;
}
/** Everything that is saved. It draws again for each change to any event. */
export function useSaved() {
  const store = useSavedStore();
  return {
    ...useSyncExternalStore(store.subscribe, store.getSnapshot),
    store,
  };
}
/** What the card of one event shows. It draws again only when that changes. */
export function useSavedEvent(id: string) {
  const store = useSavedStore();
  const { subscribe, getSnapshot } = store;
  return {
    store,
    saved: useSyncExternalStore(subscribe, () => !!getSnapshot().entries[id]),
    ready: useSyncExternalStore(subscribe, () => getSnapshot().ready),
    loadFailed: useSyncExternalStore(subscribe, () => {
      const { ready, error } = getSnapshot();
      return !ready && error !== null;
    }),
  };
}
/** What went wrong and its retry, once for a screen instead of on each card. */
export function useSavedProblem() {
  const store = useSavedStore();
  const error = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().error,
  );
  return error
    ? {
        message: error,
        label: store.getSnapshot().ready
          ? t.common.retrySaving
          : t.common.retryLoading,
        onPress: store.retry,
      }
    : null;
}
/**
 * A time at which every one of these events is in the state it is in now. It
 * changes only when a state does, so a screen is not rendered for each second.
 * Pass the same array until the events change. While not `active`, or while the
 * app is in the background, the clock stops; it catches up before the next paint.
 */
export function useEventClock(events: EventSnapshot[], active = true) {
  const [now, setNow] = useState(Date.now);
  useLayoutEffect(() => {
    if (!active) return;
    const holds = temporalStatesHold(events, now);
    let timer: ReturnType<typeof setInterval> | undefined;
    // Asking each second, instead of waiting for the next boundary, also notices
    // that the phone's clock was changed.
    const update = () => {
      const instant = Date.now();
      if (!holds(instant)) setNow(instant);
    };
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      timer = setInterval(update, 1000);
      update();
    };
    if (AppState.currentState !== 'background') start();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
      else if (state === 'background') stop();
    });
    return () => {
      stop();
      listener.remove();
    };
  }, [events, active, now]);
  return now;
}
