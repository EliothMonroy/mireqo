import { parseDiscoveryRoute } from './discovery-filters';
const valid = {
  areaId: 'coacalco',
  context: 'token',
  date: 'today',
  category: 'art',
};
test('routes carry validated identities rather than full events and reject malformed combinations', () => {
  expect(parseDiscoveryRoute(valid)).toEqual(valid);
  for (const extra of [
    { date: 'custom' },
    { category: ['art'] },
    { category: 'sports' },
    { collection: 'free' },
    { context: '' },
    { date: 'tomorrow', category: undefined, collection: 'today' },
  ])
    expect(parseDiscoveryRoute({ ...valid, ...extra })).toBeNull();
});
