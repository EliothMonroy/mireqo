import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Appearance, Text } from 'react-native';
import { AppProviders } from '../bootstrap/AppProviders';
import { useAppearance } from '../data/appearance-context';
import { useInterests } from '../data/interests-context';

// Phone storage that outlives the providers, as it does across an app restart.
const mockRows = new Map<string, string>();
let mockOpenFails = false;
// Cleared after each test, so that no cache timer keeps Jest open.
const mockClients: { clear: () => void }[] = [];
jest.mock('@tanstack/react-query', () => {
  const actual = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    QueryClient: class extends actual.QueryClient {
      constructor(...args: unknown[]) {
        super(...args);
        mockClients.push(this as unknown as { clear: () => void });
      }
    },
  };
});
jest.mock('../data/preference-sqlite', () => ({
  sqlitePreferences: () => ({
    initialize: async () => {
      if (mockOpenFails) throw new Error('database unavailable');
    },
    read: async (key: string) => mockRows.get(key) ?? null,
    write: async (key: string, value: string) => {
      mockRows.set(key, value);
    },
  }),
}));
jest.mock('../data/saved-sqlite');
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: true }),
  addNetworkStateListener: () => ({ remove: () => {} }),
}));
jest.mock('../data/catalog', () => ({
  ...jest.requireActual('../data/catalog'),
  getAreas: async () => ({ items: [] }),
}));

let apply: jest.SpyInstance;
beforeEach(() => {
  mockRows.clear();
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});
afterEach(() => {
  mockClients.splice(0).forEach((client) => client.clear());
  apply.mockRestore();
});

let probe: ReturnType<typeof useAppearance>;
function Probe() {
  const appearance = useAppearance();
  useEffect(() => {
    probe = appearance;
  });
  // What had been applied when this was drawn.
  return <Text>{`${appearance.choice} after ${apply.mock.calls.join()}`}</Text>;
}
function InterestsProbe() {
  const { items, hydrating, store } = useInterests();
  return (
    <Text onPress={() => store.toggle('art')}>
      {hydrating ? 'loading' : `chosen:${items.join()}`}
    </Text>
  );
}
const start = (screen = <Probe />) =>
  render(<AppProviders>{screen}</AppProviders>);

test('a chosen appearance is applied before the first screen after a restart', async () => {
  mockRows.set('interests', '["art"]');
  const first = start();
  await waitFor(() => expect(first.getByText('system after ')).toBeTruthy());
  act(() => probe.choose('dark'));
  await waitFor(() => expect(mockRows.get('appearance')).toBe('["dark"]'));
  expect(mockRows.get('interests')).toBe('["art"]');
  first.unmount();
  apply.mockClear();
  const second = start();
  expect(second.toJSON()).toBeNull();
  await waitFor(() => expect(second.getByText('dark after dark')).toBeTruthy());
});
test('the app still opens when local preferences cannot be opened', async () => {
  mockRows.set('appearance', '["dark"]');
  mockOpenFails = true;
  const app = start();
  await waitFor(() => expect(app.getByText('system after ')).toBeTruthy());
  expect(probe.problem?.label).toBe('Retry loading');
  mockOpenFails = false;
  await act(async () => probe.problem!.onPress());
  await waitFor(() => expect(app.getByText(/^dark after/)).toBeTruthy());
  expect(probe.problem).toBeNull();
});
test('the app loads stored interests at start, so they survive a restart', async () => {
  const first = start(<InterestsProbe />);
  await waitFor(() => expect(first.getByText('chosen:')).toBeTruthy());
  fireEvent.press(first.getByText('chosen:'));
  await waitFor(() => expect(mockRows.get('interests')).toBe('["art"]'));
  first.unmount();
  const second = start(<InterestsProbe />);
  await waitFor(() => expect(second.getByText('chosen:art')).toBeTruthy());
});
