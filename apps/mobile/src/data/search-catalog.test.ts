import { searchPage } from '../test/discovery-fixtures';
import { request } from './catalog';
import { getSearchEvents, searchKey, type SearchScope } from './search-catalog';
jest.mock('./catalog', () => ({
  ...jest.requireActual('./catalog'),
  request: jest.fn(),
}));
const scope: SearchScope = {
  areaId: 'coacalco',
  context: 'generation',
  search: {
    q: 'Música en Vivo',
    date: 'custom',
    from: '2026-12-30',
    to: '2027-01-02',
    category: ['music', 'art'],
    price: 'free',
    time: 'evening',
  },
};

test('sends every condition, repeating categories, and accepts the matching echo', async () => {
  jest.mocked(request).mockResolvedValue(searchPage(scope));
  await getSearchEvents(scope, 'next', 6);
  const path = jest.mocked(request).mock.calls.at(-1)![0];
  const params = new URLSearchParams(path.slice(path.indexOf('?')));
  expect(params.get('q')).toBe('Música en Vivo');
  expect(params.getAll('category')).toEqual(['music', 'art']);
  expect(params.get('from')).toBe('2026-12-30');
  expect(params.get('to')).toBe('2027-01-02');
  expect(params.get('cursor')).toBe('next');
});
test('rejects a response for another area, context or query', async () => {
  for (const other of [
    { ...scope, areaId: 'tultitlan' },
    { ...scope, context: 'older' },
    { ...scope, search: { ...scope.search, q: 'jazz' } },
    { ...scope, search: { ...scope.search, price: 'paid' as const } },
    { ...scope, search: { ...scope.search, category: ['music' as const] } },
  ]) {
    jest.mocked(request).mockResolvedValue(searchPage(other));
    await expect(getSearchEvents(scope, null, 6)).rejects.toThrow(
      'Search response mismatch',
    );
  }
});
test('query identity includes every result-affecting input', () => {
  const key = JSON.stringify(searchKey(scope));
  for (const other of [
    { ...scope, areaId: 'tultitlan' },
    { ...scope, context: 'newer' },
    ...Object.entries({
      q: 'jazz',
      date: 'today',
      from: '2026-12-31',
      to: '2027-01-03',
      category: ['art'],
      price: 'paid',
      time: 'night',
    }).map(([name, value]) => ({
      ...scope,
      search: { ...scope.search, [name]: value },
    })),
  ])
    expect(JSON.stringify(searchKey(other as SearchScope))).not.toBe(key);
});
