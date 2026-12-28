import { getAreas, getEvents } from './catalog';
test('rejects invalid remote responses instead of synthesizing data', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ items: [{ id: 'fabricated' }] }),
  })) as unknown as typeof fetch;
  await expect(getAreas()).rejects.toThrow();
});
test('an outage is recoverable and cannot become a local fake event list', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: false,
    status: 503,
  })) as unknown as typeof fetch;
  await expect(getEvents('coacalco', null)).rejects.toThrow('could not reach');
});
test('cursor errors ask for a refresh', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: false,
    status: 400,
  })) as unknown as typeof fetch;
  await expect(getEvents('coacalco', 'stale')).rejects.toThrow(
    'This list is out of date. Refresh to load it again.',
  );
});
