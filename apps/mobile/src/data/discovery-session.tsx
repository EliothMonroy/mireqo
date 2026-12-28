import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';
import {
  CancelledError,
  onlineManager,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  DiscoveryContextResponse,
  DiscoveryDate,
} from '@mireqo/contracts';
import { CatalogError, getAreas } from './catalog';
import { getDiscoveryContext } from './discovery-catalog';
import { useAreaPreference } from './preferences';
import { localDay } from '../domain/saved-event';
export function discoveryError(error: unknown): string | null {
  // A cancelled request made way for another one; nothing went wrong.
  if (!error || error instanceof CancelledError) return null;
  // Any other message is technical, such as that of an unreadable answer.
  return error instanceof CatalogError
    ? error.message
    : 'The catalog could not be loaded. Please try again.';
}
export function useIsOffline() {
  return !useSyncExternalStore(onlineManager.subscribe, () =>
    onlineManager.isOnline(),
  );
}
// Longer than any request takes while the app is open.
const awayFor = 30_000;
function useSession() {
  const preference = useAreaPreference();
  const client = useQueryClient();
  const [date, setDate] = useState<DiscoveryDate>('default');
  const areas = useQuery({
    queryKey: ['areas'],
    queryFn: async ({ signal }) => {
      // An early context (see below) serves only the attempt it was asked with,
      // and not when the app was away meanwhile: it can be hours old.
      const dropEarlyContext = () =>
        client.removeQueries({
          queryKey: ['discovery-context'],
          type: 'inactive',
        });
      dropEarlyContext();
      const askedAt = Date.now();
      const answer = await getAreas(signal);
      if (Date.now() - askedAt > awayFor) dropEarlyContext();
      return answer;
    },
    staleTime: Infinity,
  });
  // The stored area is most likely still offered, so its context is asked for
  // while the areas load. Nothing shows this early request or its error: the
  // query below takes over its answer once the areas confirm the area.
  const expectedArea =
    !preference.hydrating && areas.isPending ? preference.areaId : null;
  useEffect(() => {
    if (expectedArea === null) return;
    void client.prefetchQuery({
      queryKey: ['discovery-context', expectedArea],
      queryFn: ({ signal }) => getDiscoveryContext(expectedArea, signal),
      staleTime: Infinity,
    });
  }, [client, expectedArea]);
  const selectedArea = !preference.hydrating
    ? (areas.data?.items.find((area) => area.id === preference.areaId) ?? null)
    : null;
  const context = useQuery({
    queryKey: ['discovery-context', selectedArea?.id],
    queryFn: ({ signal }) => getDiscoveryContext(selectedArea!.id, signal),
    enabled: !!selectedArea,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const { refetch } = context;
  // Joins a renewal already under way, and ends when it does.
  const refresh = (): Promise<unknown> => refetch({ cancelRefetch: false });
  useEffect(() => {
    if (!selectedArea) return;
    // iOS also reports `active` after something only covered the app, such as
    // Control Center, and can report other states between background and active.
    let wasAway = AppState.currentState === 'background';
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasAway = true;
      if (state !== 'active') return;
      // A connection that returns while the app is covered sends nothing again
      // (see AppProviders), so this renews what failed or still waits.
      const unsettled = client.getQueryCache().findAll({
        type: 'active',
        predicate: ({ state: { status, fetchStatus } }) =>
          status === 'error' || fetchStatus !== 'idle',
      });
      if (wasAway || unsettled.length > 0) void refetch();
      wasAway = false;
    });
    // Current launch areas share Mexico City's fixed UTC-06 calendar. The API
    // remains the clock authority; local timers only request a new generation.
    let askedFor = '';
    const timer = setInterval(() => {
      const state = client.getQueryState<DiscoveryContextResponse>([
        'discovery-context',
        selectedArea.id,
      ]);
      if (!state?.data) return;
      const { asOf, localDate } = state.data.context;
      // The phone's clock can differ from the API's. Asking before midnight
      // there would bring the old day once more.
      const ahead = state.dataUpdatedAt - Date.parse(asOf);
      const today = localDay(Date.now() - ahead, selectedArea.timezone);
      if (today > localDate && today !== askedFor) {
        askedFor = today;
        void refetch();
      }
    }, 15_000);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [client, selectedArea, refetch]);
  return {
    areas: areas.data?.items ?? [],
    areasLoading: areas.isPending,
    areasError: discoveryError(areas.error),
    retryAreas: () => {
      void areas.refetch();
    },
    selectedArea,
    // A stored area is only known once the list of areas has loaded.
    hydrating:
      preference.hydrating || (preference.areaId !== null && areas.isPending),
    // The stored area could not be read, or the chosen one not be stored.
    areaProblem: preference.error
      ? {
          message: preference.error,
          label: 'Retry local preferences',
          onPress: preference.retry,
        }
      : null,
    selectArea: (id: string) => {
      if (
        areas.data?.items.some((area) => area.id === id) &&
        id !== preference.areaId
      ) {
        client.removeQueries({
          queryKey: ['discovery-context', id],
          exact: true,
        });
        preference.selectArea(id);
      }
    },
    date,
    setDate,
    context: context.data,
    contextError: discoveryError(context.error),
    contextLoading: !!selectedArea && context.isPending,
    refresh,
    isOffline: useIsOffline(),
  };
}
export type DiscoverySession = ReturnType<typeof useSession>;
const SessionContext = createContext<DiscoverySession | null>(null);
export function DiscoverySessionProvider({ children }: PropsWithChildren) {
  return (
    <SessionContext.Provider value={useSession()}>
      {children}
    </SessionContext.Provider>
  );
}
export function useDiscoverySession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('DiscoverySessionProvider missing');
  return session;
}
