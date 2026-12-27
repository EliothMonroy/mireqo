import { useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
import * as Network from 'expo-network';
import { createAreaPreference } from '../data/area-preference';
import { sqliteAreaStorage } from '../data/area-sqlite';
import { DiscoverySessionProvider } from '../data/discovery-session';
import { createSavedStore } from '../data/saved-store';
import { sqliteSavedStorage } from '../data/saved-sqlite';
import { SavedContext } from '../data/saved-context';
import { AreaPreferenceContext } from '../data/preferences';
import { sqlitePreferences } from '../data/preference-sqlite';
import { createRecentSearches } from '../data/recent-searches';
import { RecentSearchesContext } from '../data/recent-searches-context';
import { createInterests } from '../data/interests';
import { InterestsContext } from '../data/interests-context';
import { createAppearance } from '../data/appearance';
import { AppearanceContext } from '../data/appearance-context';
import { createReminders } from '../data/reminders';
import { RemindersContext } from '../data/reminders-context';
import { phoneReminderScheduler } from '../data/reminder-notifications';
import { AppearanceGate } from './AppearanceGate';

export function AppProviders({ children }: PropsWithChildren) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: 60_000, networkMode: 'always' },
        },
      }),
  );
  const [keyValues] = useState(sqlitePreferences);
  const [preferences] = useState(() =>
    createAreaPreference(sqliteAreaStorage(keyValues)),
  );
  const [appearance] = useState(() => createAppearance(keyValues));
  const [recents] = useState(() => createRecentSearches(keyValues));
  const [interests] = useState(() => createInterests(keyValues));
  const [saved] = useState(() => createSavedStore(sqliteSavedStorage()));
  const [reminders] = useState(() =>
    createReminders(keyValues, saved, phoneReminderScheduler()),
  );
  useEffect(() => {
    // In the order that screens wait for them. Saved events take longer the more
    // there are, and no screen needs them to open.
    void Promise.allSettled([
      appearance.hydrate(),
      preferences.hydrate(),
      recents.hydrate(),
      interests.hydrate(),
      reminders.hydrate(),
    ]).then(() => saved.hydrate());
    reminders.open();
    focusManager.setFocused(AppState.currentState === 'active');
    const appState = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') reminders.open();
    });
    const updateNetwork = (state: Network.NetworkState) => {
      // Unknown reachability is not proof of being offline.
      onlineManager.setOnline(
        state.isConnected !== false && state.isInternetReachable !== false,
      );
    };
    let active = true;
    void Network.getNetworkStateAsync()
      .then((state) => {
        if (active) updateNetwork(state);
      })
      .catch(() => {
        /* Requests remain the authority when native connectivity is unavailable. */
      });
    const network = Network.addNetworkStateListener(updateNetwork);
    return () => {
      active = false;
      appState.remove();
      network.remove();
    };
  }, [appearance, preferences, recents, interests, saved, reminders]);
  return (
    <QueryClientProvider client={client}>
      <AreaPreferenceContext.Provider value={preferences}>
        <SavedContext.Provider value={saved}>
          <RecentSearchesContext.Provider value={recents}>
            <InterestsContext.Provider value={interests}>
              <AppearanceContext.Provider value={appearance}>
                <RemindersContext.Provider value={reminders}>
                  <DiscoverySessionProvider>
                    <AppearanceGate>{children}</AppearanceGate>
                  </DiscoverySessionProvider>
                </RemindersContext.Provider>
              </AppearanceContext.Provider>
            </InterestsContext.Provider>
          </RecentSearchesContext.Provider>
        </SavedContext.Provider>
      </AreaPreferenceContext.Provider>
    </QueryClientProvider>
  );
}
