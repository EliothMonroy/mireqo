import type { DiscoveryScope } from './discovery-filters';
import {
  defaultFilters,
  searchRequest,
  type SearchFilters,
} from './search-filters';

export type FixedFilters = Partial<
  Pick<SearchFilters, 'date' | 'category' | 'price'>
>;

// What a Discover event list is named after stays fixed in it. Everything else,
// including a date chosen on Discover, starts as a removable filter.
export function listFilters({
  date,
  category,
  collection,
  interests,
}: Pick<DiscoveryScope, 'date' | 'category' | 'collection' | 'interests'>): {
  section?: keyof FixedFilters;
  fixed: FixedFilters;
  initial: SearchFilters;
} {
  const one = collection === 'music' ? 'music' : category;
  const named = interests ?? (one ? [one] : undefined);
  const fixed: FixedFilters = named
    ? { category: named }
    : collection === 'free'
      ? { price: 'free' }
      : collection === 'today' || collection === 'weekend'
        ? { date: collection }
        : {};
  return {
    section: (Object.keys(fixed) as (keyof FixedFilters)[])[0],
    fixed,
    initial:
      fixed.date || date === 'default'
        ? defaultFilters
        : { ...defaultFilters, date },
  };
}
// The API parameters for a list's fixed condition and applied filters.
export function listRequest(fixed: FixedFilters, filters: SearchFilters) {
  return searchRequest(null, { ...filters, ...fixed });
}
