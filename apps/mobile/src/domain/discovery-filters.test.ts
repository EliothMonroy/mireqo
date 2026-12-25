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
  expect(scopeTitle({ date: 'today', category: 'art' })).toBe('Art');
  expect(scopeTitle({ date: 'default', collection: 'free' })).toBe(
    'Free Events',
  );
  expect(scopeTitle({ date: 'default' })).toBe('All upcoming events');
  // In a list the current date filter decides, not the date it was opened with.
  expect(scopeTitle({ date: 'today' }, true)).toBe('All upcoming events');
  expect(scopeTitle({ date: 'default' }, false)).toBe('All events');
});
