import { defaultFilters, type SearchFilters } from './search-filters';
import { listFilters, listRequest } from './list-filters';

const any = { date: 'any', category: [], price: 'any', time: 'any' };

test.each([
  ['Happening Today', 'today', 'date', { date: 'today' }],
  ['This Weekend', 'weekend', 'date', { date: 'weekend' }],
  ['Free Events', 'free', 'price', { price: 'free' }],
  ['Music', 'music', 'category', { category: ['music'] }],
] as const)(
  '%s fixes what its title names and starts without filters',
  (_, collection, section, fixed) => {
    const list = listFilters({ date: 'default', collection });
    expect(list).toEqual({ section, fixed, initial: defaultFilters });
    expect(listRequest(list.fixed, list.initial)).toEqual({ ...any, ...fixed });
  },
);
test('a category is fixed, and a Discover date arrives as a filter', () => {
  const art = listFilters({ date: 'default', category: 'art' });
  expect(art).toEqual({
    section: 'category',
    fixed: { category: ['art'] },
    initial: defaultFilters,
  });
  const dated = listFilters({ date: 'tomorrow', category: 'art' });
  expect(dated.initial).toEqual({ ...defaultFilters, date: 'tomorrow' });
  expect(listRequest(dated.fixed, dated.initial)).toEqual({
    ...any,
    date: 'tomorrow',
    category: ['art'],
  });
  for (const collection of ['free', 'music'] as const)
    expect(listFilters({ date: 'week', collection }).initial.date).toBe('week');
});
test('the untitled list fixes nothing', () => {
  for (const date of ['default', 'weekend'] as const) {
    const list = listFilters({ date });
    expect(list.section).toBeUndefined();
    expect(list.fixed).toEqual({});
    expect(list.initial.date).toBe(date === 'default' ? 'any' : date);
  }
});
test('chosen conditions join the fixed one and can never replace it', () => {
  const chosen: SearchFilters = {
    date: 'custom',
    range: { from: '2026-09-19', to: '2026-09-22' },
    category: ['market', 'art'],
    price: 'paid',
    time: 'night',
  };
  expect(listRequest({}, chosen)).toEqual({
    date: 'custom',
    from: '2026-09-19',
    to: '2026-09-22',
    category: ['market', 'art'],
    price: 'paid',
    time: 'night',
  });
  expect(listRequest({ date: 'today' }, chosen)).toEqual({
    date: 'today',
    category: ['market', 'art'],
    price: 'paid',
    time: 'night',
  });
  expect(listRequest({ category: ['music'] }, chosen).category).toEqual([
    'music',
  ]);
  expect(listRequest({ price: 'free' }, chosen).price).toBe('free');
});
