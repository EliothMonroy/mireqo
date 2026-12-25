import {
  parseSearchEventsResponse,
  searchCriteria,
  type SearchCriteria,
  type SearchEventsQuery,
} from '@mireqo/contracts';
import { request } from './catalog';

export type SearchRequest = Pick<
  SearchEventsQuery,
  'q' | 'date' | 'from' | 'to' | 'category' | 'price' | 'time'
>;
export interface SearchScope {
  areaId: string;
  context: string;
  search: SearchRequest;
}
export function sameCriteria(a: SearchCriteria, b: SearchCriteria): boolean {
  return (
    a.q === b.q &&
    a.date === b.date &&
    a.from === b.from &&
    a.to === b.to &&
    a.category.join() === b.category.join() &&
    a.price === b.price &&
    a.time === b.time
  );
}
export async function getSearchEvents(
  scope: SearchScope,
  cursor: string | null,
  limit: number,
  signal?: AbortSignal,
) {
  const { q, date, from, to, category = [], price, time } = scope.search;
  const params = new URLSearchParams({
    areaId: scope.areaId,
    context: scope.context,
    limit: String(limit),
  });
  for (const [key, value] of Object.entries({
    q,
    date,
    from,
    to,
    price,
    time,
  }))
    if (value !== undefined) params.append(key, value);
  for (const id of category) params.append('category', id);
  if (cursor) params.set('cursor', cursor);
  const result = parseSearchEventsResponse(
    await request(`/v1/search/events?${params}`, signal),
  );
  if (
    result.area.id !== scope.areaId ||
    result.context.token !== scope.context ||
    !sameCriteria(result.query, searchCriteria(scope.search))
  )
    throw new Error('Search response mismatch');
  return result;
}
// Identifies the area and every condition, but not the browsing generation.
export function searchIdentity(areaId: string, search: SearchRequest): string {
  return JSON.stringify([areaId, searchCriteria(search)]);
}
export const searchKey = (scope: SearchScope) =>
  [
    'search',
    scope.context,
    searchIdentity(scope.areaId, scope.search),
  ] as const;
