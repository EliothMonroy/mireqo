import {
  categoryNames,
  inCatalogOrder,
  parseDiscoveryRoute,
} from './discovery-filters';

const route = { areaId: 'coacalco', context: 'token', date: 'today' };

test('interests keep known, unique categories in catalog order', () => {
  expect(inCatalogOrder(['art', 'jazz', 1, null, 'music', 'art'])).toEqual([
    'music',
    'art',
  ]);
  expect(categoryNames(['music', 'art'])).toBe('Music, Art');
});
test('a route carries interests as one param, in catalog order', () => {
  expect(parseDiscoveryRoute({ ...route, interests: 'art,music' })).toEqual({
    ...route,
    interests: ['music', 'art'],
  });
});
test.each([
  { interests: '' },
  { interests: 'jazz' },
  { interests: 'music,' },
  { interests: 'music,music' },
  { interests: ['music', 'art'] },
  { interests: 'music', category: 'art' },
  { interests: 'music', collection: 'free' },
])('a route with %p is rejected', (params) => {
  expect(parseDiscoveryRoute({ ...route, ...params })).toBeNull();
});
