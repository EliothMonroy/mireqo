import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { useDiscoveryPreview, useDiscoveryRefresh } from './discovery-results';
import { CatalogError } from './catalog';
import {
  getDiscoveryEvents,
  getDiscoveryContext,
  type DiscoveryScope,
} from './discovery-catalog';
import { page, context } from '../test/discovery-fixtures';
import { testClient } from '../test/stores';
jest.mock('./discovery-catalog');
const scope: DiscoveryScope = {
  areaId: 'coacalco',
  context: 'generation',
  date: 'default',
};
function setup() {
  const client = testClient();
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}
beforeEach(() => jest.clearAllMocks());
test('a failed new-generation section retains old content and identifies its stale snapshot', async () => {
  jest.mocked(getDiscoveryEvents).mockImplementation(async (s) => page(s));
  const { wrapper } = setup();
  const view = renderHook(
    (props: DiscoveryScope) => useDiscoveryPreview(props),
    { wrapper, initialProps: scope },
  );
  await waitFor(() => expect(view.result.current.data?.items).toHaveLength(1));
  jest
    .mocked(getDiscoveryEvents)
    .mockRejectedValueOnce(
      new CatalogError('UNAVAILABLE', 'Section unavailable'),
    );
  view.rerender({ ...scope, context: 'fresh' });
  await waitFor(() =>
    expect(view.result.current.message).toBe('Section unavailable'),
  );
  expect(view.result.current.data?.context.token).toBe('generation');
  expect(view.result.current.stale).toBe(true);
  await act(async () => {
    await view.result.current.refetch();
  });
  await waitFor(() =>
    expect(view.result.current.data?.context.token).toBe('fresh'),
  );
  expect(view.result.current.stale).toBe(false);
});
test('changing filter while a request is pending never borrows old filter content', async () => {
  jest
    .mocked(getDiscoveryEvents)
    .mockImplementation(async (s) => page(s, 'old-filter'));
  const { wrapper } = setup();
  const view = renderHook(
    (props: DiscoveryScope) => useDiscoveryPreview(props),
    { wrapper, initialProps: scope },
  );
  await waitFor(() => expect(view.result.current.data?.items).toHaveLength(1));
  jest
    .mocked(getDiscoveryEvents)
    .mockImplementation(() => new Promise(() => {}));
  view.rerender({ ...scope, date: 'tomorrow' });
  expect(view.result.current.data).toBeUndefined();
  expect(view.result.current.isPending).toBe(true);
});

test('child refresh renews the shared parent generation, and a failure retains the prior context', async () => {
  const { client, wrapper } = setup();
  client.setQueryData(['discovery-context', 'coacalco'], context());
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValueOnce(context('coacalco', 'renewed'));
  const view = renderHook(() => useDiscoveryRefresh('coacalco'), { wrapper });
  await act(async () => {
    await view.result.current.refresh();
  });
  expect(client.getQueryData(['discovery-context', 'coacalco'])).toMatchObject({
    context: { token: 'renewed' },
  });
  jest
    .mocked(getDiscoveryContext)
    .mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'Interrupted'));
  await act(async () => {
    await view.result.current.refresh();
  });
  expect(view.result.current.error).toBe('Interrupted');
  expect(client.getQueryData(['discovery-context', 'coacalco'])).toMatchObject({
    context: { token: 'renewed' },
  });
});

test('a refresh that made way for another one reports no failure', async () => {
  const { client, wrapper } = setup();
  client.setQueryData(['discovery-context', 'coacalco'], context());
  jest
    .mocked(getDiscoveryContext)
    .mockImplementation(() => new Promise(() => {}));
  const view = renderHook(() => useDiscoveryRefresh('coacalco'), { wrapper });
  await act(async () => {
    const refresh = view.result.current.refresh();
    // What choosing the area again does.
    client.removeQueries({ queryKey: ['discovery-context', 'coacalco'] });
    await refresh;
  });
  expect(view.result.current.error).toBeNull();
});

test('choosing the same area again keeps its context until the new one loads', () => {
  const { client, wrapper } = setup();
  client.setQueryData(['discovery-context', 'coacalco'], context());
  const view = renderHook((areaId: string) => useDiscoveryRefresh(areaId), {
    wrapper,
    initialProps: 'coacalco',
  });
  act(() =>
    client.removeQueries({ queryKey: ['discovery-context', 'coacalco'] }),
  );
  view.rerender('coacalco');
  expect(view.result.current.context?.token).toBe('generation');
  view.rerender('tultitlan');
  expect(view.result.current.context).toBeUndefined();
});
