import { parseDiscoveryRoute, scopeTitle } from './discovery-filters';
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
test('collection and category titles remain meaningful independently of date', () => {
  expect(scopeTitle({ category: 'art' }, false)).toBe('Art');
  expect(scopeTitle({ collection: 'free' }, true)).toBe('Free Events');
  expect(scopeTitle({}, true)).toBe('All upcoming events');
  expect(scopeTitle({}, false)).toBe('All events');
});
