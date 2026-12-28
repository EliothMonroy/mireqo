import { AppState, type AppStateStatus } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import type { DiscoveryContextResponse } from '@mireqo/contracts';
import { createAreaPreference } from './area-preference';
import { AreaPreferenceContext } from './preferences';
import {
  discoveryError,
  DiscoverySessionProvider,
  useDiscoverySession,
} from './discovery-session';
import { CatalogError, getAreas } from './catalog';
import { getDiscoveryContext } from './discovery-catalog';
import { areas, context } from '../test/discovery-fixtures';
import { memory, testClient } from '../test/stores';
jest.mock('./catalog');
jest.mock('./discovery-catalog');
async function setup(initial = 'coacalco') {
  const write = jest.fn(async () => {});
  const store = createAreaPreference({
    ...memory({ 'selected-area': initial }),
    write,
  });
  await store.hydrate();
  const client = testClient();
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <AreaPreferenceContext.Provider value={store}>
        <DiscoverySessionProvider>{children}</DiscoverySessionProvider>
      </AreaPreferenceContext.Provider>
    </QueryClientProvider>
  );
  return { ...renderHook(() => useDiscoverySession(), { wrapper }), write };
}
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getAreas).mockResolvedValue({ items: areas });
  jest
    .mocked(getDiscoveryContext)
    .mockImplementation(async (id) => context(id));
});
test('date survives area change, old area completion cannot cross identities, only area is persisted', async () => {
  let resolveOld!: (value: DiscoveryContextResponse) => void;
  jest.mocked(getDiscoveryContext).mockImplementation(async (id) =>
    id === 'coacalco'
      ? new Promise((resolve) => {
          resolveOld = resolve;
        })
      : context(id, 'new'),
  );
  const view = await setup();
  await waitFor(() => expect(view.result.current.areas).toHaveLength(2));
  expect(getDiscoveryContext).toHaveBeenCalledWith(
    'coacalco',
    expect.anything(),
  );
  act(() => {
    view.result.current.setDate('tomorrow');
    view.result.current.selectArea('tultitlan');
  });
  await waitFor(() =>
    expect(view.result.current.context?.area.id).toBe('tultitlan'),
  );
  await act(async () => resolveOld(context()));
  expect(view.result.current.context?.context.token).toBe('new');
  expect(view.result.current.date).toBe('tomorrow');
  expect(view.write).toHaveBeenCalledWith('selected-area', 'tultitlan');
  expect(view.write).toHaveBeenCalledTimes(1);
  act(() => view.result.current.setDate('default'));
  expect(view.result.current.selectedArea?.id).toBe('tultitlan');
});
test('failed clock refresh preserves previous context with explicit error and retry replaces it', async () => {
  const view = await setup();
  await waitFor(() => expect(view.result.current.context).toBeDefined());
  jest
    .mocked(getDiscoveryContext)
    .mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'API unavailable'));
  act(() => {
    void view.result.current.refresh();
  });
  await waitFor(() =>
    expect(view.result.current.contextError).toBe('API unavailable'),
  );
  expect(view.result.current.context?.context.token).toBe('generation');
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValueOnce(context('coacalco', 'fresh'));
  act(() => {
    void view.result.current.refresh();
  });
  await waitFor(() =>
    expect(view.result.current.context?.context.token).toBe('fresh'),
  );
});
test('a refresh during a renewal ends when that renewal does', async () => {
  const view = await setup();
  await waitFor(() => expect(view.result.current.context).toBeDefined());
  let resolve!: (value: DiscoveryContextResponse) => void;
  jest.mocked(getDiscoveryContext).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const calls = jest.mocked(getDiscoveryContext).mock.calls.length;
  let ended = false;
  await act(async () => {
    void view.result.current.refresh();
  });
  await act(async () => {
    void view.result.current.refresh().then(() => {
      ended = true;
    });
  });
  expect(ended).toBe(false);
  await act(async () => resolve(context('coacalco', 'fresh')));
  expect(ended).toBe(true);
  expect(getDiscoveryContext).toHaveBeenCalledTimes(calls + 1);
});
test('unknown stored area prompts selection without an error, and session starts with default date', async () => {
  jest
    .mocked(getDiscoveryContext)
    .mockRejectedValue(new CatalogError('NOT_FOUND', 'Unknown area'));
  const view = await setup('obsolete');
  await waitFor(() => expect(view.result.current.areas).toHaveLength(2));
  expect(view.result.current.selectedArea).toBeNull();
  expect(view.result.current.date).toBe('default');
  expect(view.result.current.contextError).toBeNull();
  expect(view.result.current.contextLoading).toBe(false);
  expect(getDiscoveryContext).toHaveBeenCalledTimes(1);
});

test('a return from the background renews server time without changing the selected date', async () => {
  let onState!: (state: AppStateStatus) => void;
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_type, listener) => {
      onState = listener;
      return { remove: jest.fn() };
    });
  const view = await setup();
  await waitFor(() => expect(view.result.current.context).toBeDefined());
  act(() => view.result.current.setDate('week'));
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValueOnce(context('coacalco', 'foreground'));
  act(() => onState('background'));
  act(() => onState('active'));
  await waitFor(() =>
    expect(view.result.current.context?.context.token).toBe('foreground'),
  );
  expect(view.result.current.date).toBe('week');
});

test('selected-area midnight renews relative dates without clearing the date choice', async () => {
  jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() });
  jest.useFakeTimers({ now: new Date('2026-09-19T05:59:50.000Z') });
  jest.mocked(getDiscoveryContext).mockImplementation(async (id) => ({
    ...context(id),
    context: { ...context().context, asOf: '2026-09-19T05:59:50.000Z' },
  }));
  const view = await setup();
  await waitFor(() => expect(view.result.current.context).toBeDefined());
  act(() => view.result.current.setDate('weekend'));
  const requestsBefore = jest.mocked(getDiscoveryContext).mock.calls.length;
  jest.mocked(getDiscoveryContext).mockResolvedValueOnce({
    ...context('coacalco', 'next-local-day'),
    context: {
      ...context().context,
      token: 'next-local-day',
      asOf: '2026-09-19T06:00:05.000Z',
      localDate: '2026-09-19',
    },
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(15_000);
  });
  await waitFor(() =>
    expect(view.result.current.context?.context.token).toBe('next-local-day'),
  );
  expect(getDiscoveryContext).toHaveBeenCalledTimes(requestsBefore + 1);
  expect(view.result.current.date).toBe('weekend');
  expect(view.result.current.context?.context.localDate).toBe('2026-09-19');
  await act(async () => {
    await jest.advanceTimersByTimeAsync(15_000);
  });
  expect(getDiscoveryContext).toHaveBeenCalledTimes(requestsBefore + 1);
});

test.each([
  ['ahead of', 5 * 60_000],
  ['behind', -5 * 60_000],
])(
  'a phone clock %s the API asks once, after midnight there',
  async (_, offset) => {
    jest
      .spyOn(AppState, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() });
    const midnight = Date.parse('2026-09-19T06:00:00.000Z');
    jest.useFakeTimers({ now: midnight - 40_000 + offset });
    jest.mocked(getDiscoveryContext).mockImplementation(async (id) => {
      const asOf = new Date(Date.now() - offset).toISOString();
      const localDate =
        Date.parse(asOf) < midnight ? '2026-09-18' : '2026-09-19';
      return {
        ...context(id),
        context: { ...context().context, token: asOf, asOf, localDate },
      };
    });
    const view = await setup();
    await waitFor(() => expect(view.result.current.context).toBeDefined());
    const day = () => view.result.current.context!.context.localDate;
    expect(day()).toBe('2026-09-18');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(day()).toBe('2026-09-19');
    expect(getDiscoveryContext).toHaveBeenCalledTimes(2);
  },
);
test('a renewal that fails at midnight is not repeated without end', async () => {
  jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() });
  jest.useFakeTimers({ now: new Date('2026-09-19T05:59:50.000Z') });
  jest.mocked(getDiscoveryContext).mockResolvedValueOnce({
    ...context(),
    context: { ...context().context, asOf: '2026-09-19T05:59:50.000Z' },
  });
  const view = await setup();
  await waitFor(() => expect(view.result.current.context).toBeDefined());
  jest
    .mocked(getDiscoveryContext)
    .mockRejectedValue(new CatalogError('UNAVAILABLE', 'API unavailable'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(10 * 60_000);
  });
  expect(view.result.current.contextError).toBe('API unavailable');
  expect(getDiscoveryContext).toHaveBeenCalledTimes(2);
});
test('only messages written for people are shown', () => {
  expect(discoveryError(new CatalogError('UNAVAILABLE', 'Try later.'))).toBe(
    'Try later.',
  );
  expect(discoveryError(new Error('Invalid search response'))).toBe(
    'The catalog could not be loaded. Please try again.',
  );
  expect(discoveryError(null)).toBeNull();
});
