import type {
  DiscoveryDate,
  DiscoveryCategory,
  DiscoveryCollection,
} from '@mireqo/contracts';
export interface DiscoveryScope {
  areaId: string;
  context: string;
  date: DiscoveryDate;
  category?: DiscoveryCategory;
  collection?: DiscoveryCollection;
  // The condition of a recommendations list.
  interests?: DiscoveryCategory[];
}
export const dates: { id: DiscoveryDate; label: string }[] = [
  { id: 'default', label: 'Upcoming' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'weekend', label: 'This Weekend' },
  { id: 'week', label: 'This Week' },
];
export const categories: { id: DiscoveryCategory; label: string }[] = [
  { id: 'music', label: 'Music' },
  { id: 'market', label: 'Market' },
  { id: 'art', label: 'Art' },
  { id: 'outdoors', label: 'Outdoors' },
];
// Known categories, once each, in catalog order.
export function inCatalogOrder(
  values: readonly unknown[],
): DiscoveryCategory[] {
  return categories.map((item) => item.id).filter((id) => values.includes(id));
}
export function categoryNames(ids: readonly DiscoveryCategory[]): string {
  return categories
    .filter((item) => ids.includes(item.id))
    .map((item) => item.label)
    .join(', ');
}
export const collections: { id: DiscoveryCollection; label: string }[] = [
  { id: 'today', label: 'Happening Today' },
  { id: 'weekend', label: 'This Weekend' },
  { id: 'free', label: 'Free Events' },
  { id: 'music', label: 'Music' },
];
export function scopeTitle(
  scope: Pick<DiscoveryScope, 'category' | 'collection' | 'date' | 'interests'>,
  // A list's date filter can change after it was opened.
  anyDate = scope.date === 'default',
): string {
  return (
    (scope.interests && 'Recommended For You') ||
    (scope.collection &&
      collections.find((item) => item.id === scope.collection)?.label) ||
    (scope.category &&
      categories.find((item) => item.id === scope.category)?.label) ||
    (anyDate ? 'All upcoming events' : 'All events')
  );
}
// Route values are external input, including deep links. Never coerce arrays or unknown filters.
export function parseDiscoveryRoute(
  params: Record<string, string | string[] | undefined>,
): DiscoveryScope | null {
  const { areaId, context, date, category, collection, interests } = params;
  if (
    typeof areaId !== 'string' ||
    !areaId ||
    areaId.length > 80 ||
    typeof context !== 'string' ||
    !context ||
    context.length > 2048 ||
    typeof date !== 'string' ||
    !dates.some((item) => item.id === date)
  )
    return null;
  if (
    category !== undefined &&
    (typeof category !== 'string' ||
      !categories.some((item) => item.id === category))
  )
    return null;
  if (
    collection !== undefined &&
    (typeof collection !== 'string' ||
      !collections.some((item) => item.id === collection))
  )
    return null;
  if (category && collection) return null;
  // One comma-separated param.
  let chosen: DiscoveryCategory[] | undefined;
  if (interests !== undefined) {
    if (typeof interests !== 'string' || category || collection) return null;
    const values = interests.split(',');
    chosen = inCatalogOrder(values);
    // Anything unknown, repeated or empty makes the counts differ.
    if (chosen.length !== values.length) return null;
  }
  if (
    (collection === 'today' || collection === 'weekend') &&
    date !== 'default'
  )
    return null;
  return {
    areaId,
    context,
    date: date as DiscoveryDate,
    ...(category ? { category: category as DiscoveryCategory } : {}),
    ...(collection ? { collection: collection as DiscoveryCollection } : {}),
    ...(chosen ? { interests: chosen } : {}),
  };
}
