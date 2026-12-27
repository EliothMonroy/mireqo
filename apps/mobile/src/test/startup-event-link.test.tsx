import { act, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import MainTabs from '../app/(tabs)/_layout';
import EventRoute from '../app/event';
import { AppProviders } from '../bootstrap/AppProviders';
import { createLaunch, RootNavigator } from '../bootstrap/RootNavigator';
import { summarySnapshot } from '../domain/saved-event';
import { context, page } from './discovery-fixtures';

const ctx = context();
const summary = summarySnapshot(
  {
    ...page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
    title: 'Saved title',
  },
  ctx.area,
  ctx.demo,
);
const current = {
  event: { ...summary.event, title: 'Current title' },
  area: ctx.area,
  demo: ctx.demo,
  details: {
    endsAt: null,
    description: 'Current description',
    address: null,
    externalUrl: null,
  },
};

const mockPhone = {
  rows: [] as { id: string; snapshot: string }[],
  requests: 0,
  answer: async (): Promise<unknown> => null,
  release: () => {},
  held: Promise.resolve(),
};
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
// The real adapters and their queue run over this database.
jest.mock('expo-sqlite', () => {
  const db = {
    execAsync: async () => {},
    getFirstAsync: async (sql: string, key: string) =>
      sql.includes('MAX(version)')
        ? { version: 1 }
        : key === 'selected-area'
          ? { value: 'coacalco' }
          : null,
    getAllAsync: async () => {
      await mockPhone.held;
      return mockPhone.rows;
    },
    runAsync: async (sql: string, id: string, snapshot: string) => {
      if (sql.startsWith('INSERT INTO mireqo_saved_events'))
        mockPhone.rows = [{ id, snapshot }];
    },
    withExclusiveTransactionAsync: async (
      work: (tx: unknown) => Promise<void>,
    ) => work(db),
  };
  return { openDatabaseAsync: async () => db };
});
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: true }),
  addNetworkStateListener: () => ({ remove: () => {} }),
}));
jest.mock('../data/catalog', () => ({
  ...jest.requireActual('../data/catalog'),
  getAreas: async () => ({ items: [] }),
  request: async () => {
    mockPhone.requests++;
    return mockPhone.answer();
  },
}));

beforeEach(() => {
  mockPhone.rows = [{ id: 'one', snapshot: JSON.stringify(summary) }];
  mockPhone.requests = 0;
  mockPhone.answer = async () => current;
  mockPhone.held = new Promise((resolve) => {
    mockPhone.release = resolve;
  });
});
afterEach(() => mockClients.splice(0).forEach((client) => client.clear()));

// The router's test renderer uses fake timers; everything here is promises.
const pause = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(100);
  });
function open() {
  const launch = createLaunch();
  const Root = ({ children }: { children?: ReactNode }) => (
    <AppProviders>
      <RootNavigator launch={launch} />
      {children}
    </AppProviders>
  );
  return renderRouter(
    {
      _layout: () => <Root />,
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/_layout': () => <Text>Discover tab</Text>,
      '(tabs)/search': () => null,
      '(tabs)/saved': () => null,
      '(tabs)/settings': () => null,
      'onboarding/_layout': () => null,
      interests: () => null,
      about: () => null,
      event: EventRoute,
    },
    { initialUrl: '/event?id=one' },
  );
}

test('a saved event opened by a link at launch keeps its current details, even when they arrive before saved events are restored', async () => {
  open();
  await pause();
  await act(async () => mockPhone.release());
  await waitFor(() => expect(screen.getByText('Current title')).toBeTruthy());
  await pause();
  expect(mockPhone.requests).toBe(1);
  expect(JSON.parse(mockPhone.rows[0]!.snapshot)).toMatchObject({
    event: { title: 'Current title' },
    details: { description: 'Current description' },
  });
});

test('an offline launch on a saved event never says that it could not be loaded, and shows its last-known information', async () => {
  mockPhone.answer = async () => {
    throw new Error('offline');
  };
  open();
  await pause();
  // Whether a saved copy exists is not known yet.
  expect(screen.queryByText(/could not be loaded/)).toBeNull();
  await act(async () => mockPhone.release());
  await waitFor(() => expect(screen.getByText('Saved title')).toBeTruthy());
  await waitFor(() =>
    expect(screen.queryByText(/could not be loaded/)).toBeNull(),
  );
});

test('an event that is not saved shows its details at once, or an error once saved events are known', async () => {
  mockPhone.rows = [];
  const online = open();
  await pause();
  expect(screen.getByText('Current title')).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  await act(async () => mockPhone.release());
  await waitFor(() => expect(screen.getByText('♡ Save event')).toBeTruthy());
  await pause();
  expect(mockPhone.rows).toEqual([]);
  online.unmount();

  mockPhone.held = new Promise((resolve) => {
    mockPhone.release = resolve;
  });
  mockPhone.answer = async () => {
    throw new Error('offline');
  };
  open();
  await pause();
  expect(screen.getByRole('progressbar')).toBeTruthy();
  await act(async () => mockPhone.release());
  await waitFor(() =>
    expect(screen.getByText(/could not be loaded/)).toBeTruthy(),
  );
  expect(screen.queryByRole('progressbar')).toBeNull();
});

test('closing the app during the restore, after details arrived, causes no error', async () => {
  const errors = jest.spyOn(console, 'error');
  const app = open();
  await pause();
  app.unmount();
  await act(async () => mockPhone.release());
  await pause();
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
  expect(JSON.parse(mockPhone.rows[0]!.snapshot).event.title).toBe(
    'Current title',
  );
});
