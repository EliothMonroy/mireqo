import {
  categoryNames,
  inCatalogOrder,
  parseDiscoveryRoute,
  scopeTitle,
} from './discovery-filters';
import { listFilters, listRequest } from './list-filters';
import { defaultFilters } from './search-filters';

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
test('interests name the list, stay fixed in it and combine with the date', () => {
  const scope = { date: 'today' as const, interests: ['music' as const] };
  expect(scopeTitle(scope)).toBe('Recommended For You');
  const list = listFilters(scope);
  expect(list).toEqual({
    section: 'category',
    fixed: { category: ['music'] },
    initial: { ...defaultFilters, date: 'today' },
  });
  expect(listRequest(list.fixed, defaultFilters)).toEqual({
    date: 'any',
    category: ['music'],
    price: 'any',
    time: 'any',
  });
});
