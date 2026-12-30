import {
  normalizeSearchText,
  type DiscoveryCategory,
  type SearchDate,
  type SearchPrice,
  type SearchTime,
} from '@mireqo/contracts';
import { remainingRange, type DateRange } from './calendar';
import { categories, inCatalogOrder } from './discovery-filters';
import { locale, t } from '../text';

export interface SearchFilters {
  date: SearchDate;
  // Set only for the custom date, once a day has been chosen.
  range: DateRange | null;
  category: DiscoveryCategory[];
  price: SearchPrice;
  time: SearchTime;
}
export const defaultFilters: SearchFilters = {
  date: 'any',
  range: null,
  category: [],
  price: 'any',
  time: 'any',
};
export const searchDates: { id: SearchDate; label: string }[] = [
  { id: 'any', label: t.dates.any },
  { id: 'today', label: t.dates.today },
  { id: 'tomorrow', label: t.dates.tomorrow },
  { id: 'weekend', label: t.dates.weekend },
  { id: 'week', label: t.dates.week },
  { id: 'next-week', label: t.dates.nextWeek },
  { id: 'custom', label: t.dates.custom },
];
export const searchPrices: { id: SearchPrice; label: string }[] = [
  { id: 'any', label: t.prices.any },
  { id: 'free', label: t.prices.free },
  { id: 'paid', label: t.prices.paid },
];
export const searchTimes: { id: SearchTime; label: string }[] = [
  { id: 'any', label: t.times.any },
  { id: 'morning', label: t.times.morning },
  { id: 'afternoon', label: t.times.afternoon },
  { id: 'evening', label: t.times.evening },
  { id: 'night', label: t.times.night },
];
export function isCompleteFilters(filters: SearchFilters): boolean {
  return filters.date !== 'custom' || filters.range !== null;
}
// The filters that apply on `today`: passed days of a custom date are dropped,
// and a date with no day left is removed.
export function filtersInEffect(
  filters: SearchFilters,
  today: string | undefined,
): SearchFilters {
  if (!today || !filters.range) return filters;
  const range = remainingRange(filters.range, today);
  if (range === filters.range) return filters;
  return range
    ? { ...filters, range }
    : { ...filters, date: 'any', range: null };
}
export function toggleCategory(
  filters: SearchFilters,
  id: DiscoveryCategory,
): SearchFilters {
  const selected = filters.category.includes(id);
  return {
    ...filters,
    category: selected
      ? filters.category.filter((item) => item !== id)
      : inCatalogOrder([...filters.category, id]),
  };
}
interface FilterChip {
  key: string;
  label: string;
  without: SearchFilters;
}
function dayLabel(date: string, today: string | undefined): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: today?.startsWith(date.slice(0, 4)) ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
export function rangeLabel(range: DateRange, today?: string): string {
  return range.from === range.to
    ? dayLabel(range.from, today)
    : `${dayLabel(range.from, today)} – ${dayLabel(range.to, today)}`;
}
// One chip for each condition; `without` is the filters after removing it.
export function filterChips(
  filters: SearchFilters,
  today?: string,
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.date !== 'any')
    chips.push({
      key: 'date',
      label:
        filters.date === 'custom' && filters.range
          ? rangeLabel(filters.range, today)
          : searchDates.find((item) => item.id === filters.date)!.label,
      without: { ...filters, date: 'any', range: null },
    });
  for (const id of filters.category)
    chips.push({
      key: `category-${id}`,
      label: categories.find((item) => item.id === id)!.label,
      without: toggleCategory(filters, id),
    });
  if (filters.price !== 'any')
    chips.push({
      key: 'price',
      label: searchPrices.find((item) => item.id === filters.price)!.label,
      without: { ...filters, price: 'any' },
    });
  if (filters.time !== 'any')
    chips.push({
      key: 'time',
      label: searchTimes.find((item) => item.id === filters.time)!.label,
      without: { ...filters, time: 'any' },
    });
  return chips;
}
export function countFilters(filters: SearchFilters): number {
  return filterChips(filters).length;
}
export function searchRequest(query: string | null, filters: SearchFilters) {
  return {
    ...(query === null ? {} : { q: query }),
    date: filters.date,
    ...(filters.date === 'custom' && filters.range
      ? { from: filters.range.from, to: filters.range.to }
      : {}),
    category: filters.category,
    price: filters.price,
    time: filters.time,
  };
}

const MAX_RECENT_SEARCHES = 8;
export function addRecentSearch(recent: string[], text: string): string[] {
  const value = text.trim();
  const key = normalizeSearchText(value);
  return [
    value,
    ...recent.filter((item) => normalizeSearchText(item) !== key),
  ].slice(0, MAX_RECENT_SEARCHES);
}
export function removeRecentSearch(recent: string[], text: string): string[] {
  const key = normalizeSearchText(text);
  return recent.filter((item) => normalizeSearchText(item) !== key);
}
// Suggestions come only from this device's recent searches and the categories.
export function searchSuggestions(recent: string[], text: string) {
  const typed = normalizeSearchText(text);
  if (!typed) return { recent: text.trim() ? [] : recent, categories: [] };
  return {
    recent: recent.filter((item) => normalizeSearchText(item).includes(typed)),
    categories: categories.filter((item) =>
      normalizeSearchText(item.label).startsWith(typed),
    ),
  };
}
