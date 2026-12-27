import { act, render, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { AppProviders } from '../bootstrap/AppProviders';
import { useAreaPreference } from '../data/preferences';
import { useSaved } from '../data/saved-context';

const mockPhone = {
  log: [] as string[],
  fails: false,
  finishSaved: () => {},
};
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
      if (mockPhone.fails) throw new Error('database unavailable');
    },
    read: async (key: string) => {
      mockPhone.log.push(key);
      return key === 'selected-area' ? 'coacalco' : null;
    },
    write: async () => {},
  }),
}));
jest.mock('../data/saved-sqlite', () => ({
  sqliteSavedStorage: () => ({
    initialize: async () => {
      mockPhone.log.push('saved');
    },
    read: () =>
      new Promise((resolve) => {
        mockPhone.finishSaved = () => resolve([]);
      }),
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

beforeEach(() => {
  mockPhone.log = [];
  mockPhone.fails = false;
});
afterEach(() => mockClients.splice(0).forEach((client) => client.clear()));

let retryArea = () => {};
function Probe() {
  const area = useAreaPreference();
  const saved = useSaved();
  useEffect(() => {
    retryArea = area.retryPersistence;
  });
  return (
    <Text>
      {area.hydrating ? 'area unknown' : `area ${area.areaId ?? area.error}`}
      {saved.ready ? ', saved ready' : ', saved unread'}
    </Text>
  );
}
const start = () =>
  render(
    <AppProviders>
      <Probe />
    </AppProviders>,
  );

test('the area is known while saved events are still being read, and they are read last', async () => {
  const app = start();
  await waitFor(() =>
    expect(app.getByText('area coacalco, saved unread')).toBeTruthy(),
  );
  await waitFor(() => expect(mockPhone.log).toContain('saved'));
  expect(mockPhone.log).toEqual([
    'appearance',
    'selected-area',
    'recent-searches',
    'interests',
    'reminders',
    'saved',
  ]);
  await act(async () => mockPhone.finishSaved());
  await waitFor(() =>
    expect(app.getByText('area coacalco, saved ready')).toBeTruthy(),
  );
  app.unmount();
});

test('saved events are still restored when preferences fail, and the area can be retried', async () => {
  mockPhone.fails = true;
  const app = start();
  await waitFor(() =>
    expect(app.getByText(/could not be restored.*saved unread/)).toBeTruthy(),
  );
  await waitFor(() => expect(mockPhone.log).toEqual(['saved']));
  await act(async () => mockPhone.finishSaved());
  await waitFor(() => expect(app.getByText(/saved ready/)).toBeTruthy());
  mockPhone.fails = false;
  await act(async () => retryArea());
  await waitFor(() =>
    expect(app.getByText('area coacalco, saved ready')).toBeTruthy(),
  );
  app.unmount();
});
