import { getAreas, request } from './catalog';
test('rejects invalid remote responses instead of synthesizing data', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ items: [{ id: 'fabricated' }] }),
  })) as unknown as typeof fetch;
  await expect(getAreas()).rejects.toThrow();
});
test('a refused request asks for a refresh', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: false,
    status: 400,
  })) as unknown as typeof fetch;
  await expect(request('/v1/areas')).rejects.toThrow(
    'This list is out of date. Refresh to load it again.',
  );
});
