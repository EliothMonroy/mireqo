import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AppProviders } from '../bootstrap/AppProviders';
import { useInterests } from '../data/interests-context';

// Phone storage that outlives the providers, as it does across an app restart.
const mockRows = new Map<string, string>();
jest.mock('../data/preference-sqlite', () => ({
  sqlitePreferences: () => ({
    initialize: async () => {},
    read: async (key: string) => mockRows.get(key) ?? null,
    write: async (key: string, value: string) => {
      mockRows.set(key, value);
    },
  }),
}));
jest.mock('../data/saved-sqlite', () => ({
  sqliteSavedStorage: () => ({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  }),
}));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: true }),
  addNetworkStateListener: () => ({ remove: () => {} }),
}));
jest.mock('../data/catalog', () => ({
  ...jest.requireActual('../data/catalog'),
  getAreas: async () => ({ items: [] }),
}));

function Probe() {
  const { items, hydrating, store } = useInterests();
  return (
    <Text onPress={() => store.toggle('art')}>
      {hydrating ? 'loading' : `chosen:${items.join()}`}
    </Text>
  );
}
const start = () =>
  render(
    <AppProviders>
      <Probe />
    </AppProviders>,
  );

test('the app loads stored interests at start, so they survive a restart', async () => {
  const first = start();
  await waitFor(() => expect(first.getByText('chosen:')).toBeTruthy());
  fireEvent.press(first.getByText('chosen:'));
  await waitFor(() => expect(mockRows.get('interests')).toBe('["art"]'));
  first.unmount();
  const second = start();
  await waitFor(() => expect(second.getByText('chosen:art')).toBeTruthy());
  second.unmount();
});
