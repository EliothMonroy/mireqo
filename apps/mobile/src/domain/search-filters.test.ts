import { isValidSearchRequest, normalizeSearchText } from '@mireqo/contracts';
import {
  addRecentSearch,
  countFilters,
  defaultFilters,
  filterChips,
  filtersInEffect,
  isCompleteFilters,
  removeRecentSearch,
  searchRequest,
  searchSuggestions,
  toggleCategory,
  type SearchFilters,
} from './search-filters';

const combined: SearchFilters = {
  date: 'custom',
  range: { from: '2026-12-30', to: '2027-01-02' },
  category: ['music', 'art'],
  price: 'free',
  time: 'evening',
};

test('date, price and time count once and every category counts', () => {
  expect(countFilters(defaultFilters)).toBe(0);
  expect(countFilters(combined)).toBe(5);
  expect(countFilters({ ...defaultFilters, date: 'next-week' })).toBe(1);
});
test('each chip removes exactly its own condition', () => {
  const chips = filterChips(combined, '2026-12-24');
  expect(chips.map((chip) => chip.label)).toEqual([
    'Dec 30 – Jan 2, 2027',
    'Music',
    'Art',
    'Free',
    'Evening',
  ]);
  expect(chips[0]!.without).toEqual({ ...combined, date: 'any', range: null });
  expect(chips[1]!.without).toEqual({ ...combined, category: ['art'] });
  expect(chips[3]!.without).toEqual({ ...combined, price: 'any' });
  expect(chips[4]!.without).toEqual({ ...combined, time: 'any' });
});
test('categories keep one order and requests are valid for the API', () => {
  expect(
    toggleCategory({ ...defaultFilters, category: ['art'] }, 'music').category,
  ).toEqual(['music', 'art']);
  expect(isValidSearchRequest(searchRequest('Café', combined))).toBe(true);
  expect(isValidSearchRequest(searchRequest(null, defaultFilters))).toBe(true);
  expect(searchRequest(null, combined)).not.toHaveProperty('q');
  expect(
    isCompleteFilters({ ...defaultFilters, date: 'custom', range: null }),
  ).toBe(false);
});
test('recent searches are newest first, limited to eight and unique by normalized text', () => {
  let recent: string[] = [];
  for (let index = 0; index < 10; index++)
    recent = addRecentSearch(recent, `search ${index}`);
  expect(recent).toHaveLength(8);
  expect(recent[0]).toBe('search 9');
  recent = addRecentSearch(['Jazz', 'Café Tacvba'], '  CAFE tacvba ');
  expect(recent).toEqual(['CAFE tacvba', 'Jazz']);
  expect(removeRecentSearch(recent, 'café Tacvba')).toEqual(['Jazz']);
});
test('suggestions match recents and categories, and show every recent when empty', () => {
  const recent = ['Jazz night', 'Música'];
  expect(searchSuggestions(recent, '').recent).toEqual(recent);
  expect(searchSuggestions(recent, 'mus').recent).toEqual(['Música']);
  expect(searchSuggestions(recent, 'mus').categories).toEqual([
    { id: 'music', label: 'Music' },
  ]);
  expect(searchSuggestions(recent, '!!').recent).toEqual([]);
  expect(normalizeSearchText('Música')).toBe('musica');
});

test('passed days of a custom date are not in effect', () => {
  // `combined` runs from 2026-12-30 to 2027-01-02.
  expect(filtersInEffect(combined, '2026-12-30')).toBe(combined);
  expect(filtersInEffect(combined, '2027-01-01')).toEqual({
    ...combined,
    range: { from: '2027-01-01', to: '2027-01-02' },
  });
  expect(filtersInEffect(combined, '2027-01-03')).toEqual({
    ...combined,
    date: 'any',
    range: null,
  });
  // The area's day is not known yet.
  expect(filtersInEffect(combined, undefined)).toBe(combined);
  const named: SearchFilters = { ...defaultFilters, date: 'weekend' };
  expect(filtersInEffect(named, '2027-01-03')).toBe(named);
});
