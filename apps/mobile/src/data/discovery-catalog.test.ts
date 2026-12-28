import {
  getDiscoveryContext,
  getDiscoveryEvents,
  discoveryKey,
} from './discovery-catalog';
import { getSearchEvents } from './search-catalog';
import { context, page } from '../test/discovery-fixtures';
const scope = {
  areaId: 'coacalco',
  context: 'generation',
  date: 'today' as const,
  collection: 'free' as const,
};
function response(value: unknown) {
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => value,
  })) as unknown as typeof fetch;
}
test('validates effective context and area instead of accepting malformed responses', async () => {
  response(context('tultitlan'));
  await expect(getDiscoveryContext('coacalco')).rejects.toThrow(
    'area mismatch',
  );
  response({
    ...context(),
    context: { ...context().context, localDate: '2026-09-19' },
  });
  await expect(getDiscoveryContext('coacalco')).rejects.toThrow('context');
});
test('passes full filter context, rejecting mismatched response identities', async () => {
  response(page(scope));
  await expect(getDiscoveryEvents(scope)).resolves.toMatchObject({
    filters: { collection: 'free', date: 'today' },
  });
  expect(jest.mocked(globalThis.fetch).mock.calls[0]![0]).toContain(
    'context=generation&date=today&collection=free&limit=2',
  );
  for (const override of [
    { context: 'other' },
    { date: 'tomorrow' as const },
    { collection: 'music' as const },
  ]) {
    response(page({ ...scope, ...override }));
    await expect(getDiscoveryEvents(scope)).rejects.toThrow('context mismatch');
  }
});
test('query identities include every scope', () => {
  const baseline = discoveryKey(scope);
  for (const override of [
    { areaId: 'tultitlan' },
    { context: 'next' },
    { date: 'week' as const },
    { collection: 'weekend' as const },
  ])
    expect(discoveryKey({ ...scope, ...override })).not.toEqual(baseline);
});
test.each([
  [
    'the context',
    (signal: AbortSignal) => getDiscoveryContext('coacalco', signal),
  ],
  ['a section', (signal: AbortSignal) => getDiscoveryEvents(scope, signal)],
  [
    'a search',
    (signal: AbortSignal) =>
      getSearchEvents({ ...scope, search: {} }, null, 6, signal),
  ],
])('cancelling %s cancels its request', async (_, ask) => {
  globalThis.fetch = ((_, options) =>
    new Promise((_resolve, reject) =>
      options!.signal!.addEventListener('abort', () =>
        reject(new Error('cancelled')),
      ),
    )) as typeof fetch;
  const controller = new AbortController();
  const answer = ask(controller.signal);
  controller.abort();
  await expect(answer).rejects.toThrow('cancelled');
});
