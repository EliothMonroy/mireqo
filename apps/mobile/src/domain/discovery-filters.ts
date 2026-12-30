import type {
  DiscoveryDate,
  DiscoveryCategory,
  DiscoveryCollection,
} from '@mireqo/contracts';
import { t } from '../text';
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
  { id: 'default', label: t.dates.upcoming },
  { id: 'today', label: t.dates.today },
  { id: 'tomorrow', label: t.dates.tomorrow },
  { id: 'weekend', label: t.dates.weekend },
  { id: 'week', label: t.dates.week },
];
export const categories: { id: DiscoveryCategory; label: string }[] = [
  { id: 'music', label: t.categories.music },
  { id: 'market', label: t.categories.market },
  { id: 'art', label: t.categories.art },
  { id: 'outdoors', label: t.categories.outdoors },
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
  { id: 'today', label: t.discover.today },
  { id: 'weekend', label: t.discover.weekend },
  { id: 'free', label: t.discover.free },
  { id: 'music', label: t.discover.music },
];
export function scopeTitle(
  scope: Pick<DiscoveryScope, 'category' | 'collection' | 'interests'>,
  // Not in the scope: a list's date filter can change after it was opened.
  anyDate: boolean,
): string {
  return (
    (scope.interests && t.discover.recommended) ||
    (scope.collection &&
      collections.find((item) => item.id === scope.collection)?.label) ||
    (scope.category &&
      categories.find((item) => item.id === scope.category)?.label) ||
    (anyDate ? t.discover.allUpcoming : t.discover.all)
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
    !dates.some((item) => item.id === date)
  )
    return null;
  if (
    category !== undefined &&
    !categories.some((item) => item.id === category)
  )
    return null;
  if (
    collection !== undefined &&
    !collections.some((item) => item.id === collection)
  )
    return null;
  if (category && collection) return null;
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
