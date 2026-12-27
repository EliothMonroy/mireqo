import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import {
  AreaSchema,
  DemoSchema,
  EventsResponseSchema,
  parseEventsResponse,
  validDate,
} from './catalog.ts';
import {
  DiscoveryCategorySchema,
  DiscoveryContextSchema,
  parseDiscoveryContextResponse,
  type DiscoveryCategory,
} from './discovery.ts';

const object = { additionalProperties: false };
const categoryOrder: DiscoveryCategory[] = [
  'music',
  'market',
  'art',
  'outdoors',
];
const dates = [
  'any',
  'today',
  'tomorrow',
  'weekend',
  'week',
  'next-week',
  'custom',
] as const;
const prices = ['any', 'free', 'paid'] as const;
const times = ['any', 'morning', 'afternoon', 'evening', 'night'] as const;
export type SearchDate = (typeof dates)[number];
export type SearchPrice = (typeof prices)[number];
export type SearchTime = (typeof times)[number];
// Explicit literal unions keep the inferred contract narrow for consumers.
function choice<Option extends string>(
  values: readonly Option[],
  options?: { default: NoInfer<Option> },
) {
  return Type.Unsafe<Option>(
    Type.Union(
      values.map((value) => Type.Literal(value)),
      options,
    ),
  );
}
export const SearchDateSchema = choice(dates);
export const SearchPriceSchema = choice(prices);
export const SearchTimeSchema = choice(times);

// The backend stores event text by the same rule, written in SQL in its migration
// 005: a change here needs a new migration. The class covers accents and other
// combining diacritics, including kana voicing marks.
const SEARCH_COMBINING_MARKS =
  '[\\u0300-\\u036f\\u1ab0-\\u1aff\\u1dc0-\\u1dff\\u20d0-\\u20ff\\u3099\\u309a\\ufe20-\\ufe2f]';

// Lowercase words separated by single spaces. A word is a run of Unicode
// alphabetic characters or ASCII digits; everything else separates words.
export function normalizeSearchText(value: string): string {
  const folded = value
    .normalize('NFD')
    .replace(new RegExp(SEARCH_COMBINING_MARKS, 'g'), '')
    .normalize('NFC');
  // Lowercasing one character at a time matches PostgreSQL's simple case mapping.
  return Array.from(folded, (character) => character.toLowerCase())
    .join('')
    .replaceAll('ς', 'σ')
    .split(/[^\p{Alphabetic}0-9]+/u)
    .filter(Boolean)
    .join(' ');
}
function hasSearchableText(value: string): boolean {
  return Array.from(normalizeSearchText(value).replaceAll(' ', '')).length >= 2;
}
export function isValidSearchText(value: string): boolean {
  return Array.from(value).length <= 80 && hasSearchableText(value);
}

const isoDate = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const categories = Type.Array(DiscoveryCategorySchema, {
  uniqueItems: true,
  maxItems: categoryOrder.length,
});
export const SearchEventsQuerySchema = Type.Object(
  {
    // PostgreSQL text cannot hold NUL, so reject it as a bad request here.
    areaId: Type.String({
      minLength: 1,
      maxLength: 80,
      pattern: '^[^\\u0000]+$',
    }),
    context: Type.String({ minLength: 1, maxLength: 2048 }),
    q: Type.Optional(Type.String({ maxLength: 80 })),
    date: Type.Optional(choice(dates, { default: 'any' })),
    from: Type.Optional(isoDate),
    to: Type.Optional(isoDate),
    category: Type.Optional(categories),
    price: Type.Optional(choice(prices, { default: 'any' })),
    time: Type.Optional(choice(times, { default: 'any' })),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 30, default: 6 })),
    cursor: Type.Optional(Type.String({ minLength: 1, maxLength: 4096 })),
  },
  object,
);
export type SearchEventsQuery = Static<typeof SearchEventsQuerySchema>;
// The normalized form of a request, echoed by the response.
export const SearchCriteriaSchema = Type.Object(
  {
    q: Type.Union([Type.String(), Type.Null()]),
    date: SearchDateSchema,
    from: Type.Union([isoDate, Type.Null()]),
    to: Type.Union([isoDate, Type.Null()]),
    category: categories,
    price: SearchPriceSchema,
    time: SearchTimeSchema,
  },
  object,
);
export type SearchCriteria = Static<typeof SearchCriteriaSchema>;
export const SearchEventsResponseSchema = Type.Object(
  {
    ...EventsResponseSchema.properties,
    nextCursor: Type.Union([Type.String({ maxLength: 4096 }), Type.Null()]),
    context: DiscoveryContextSchema,
    total: Type.Integer({ minimum: 0 }),
    query: SearchCriteriaSchema,
  },
  object,
);
export type SearchEventsResponse = Static<typeof SearchEventsResponseSchema>;

interface SearchRequest {
  q?: string;
  date?: string;
  from?: string;
  to?: string;
  category?: readonly string[];
  price?: string;
  time?: string;
}
function includes(values: readonly string[], value: string): boolean {
  return values.includes(value);
}
// A custom range counts both ends and spans at most one leap year of days.
function isValidRange(from: string, to: string): boolean {
  if (!validDate(from) || !validDate(to)) return false;
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  return days >= 1 && days <= 366;
}
function isValidFilters(request: SearchRequest): boolean {
  const { date = 'any', from, to, category = [] } = request;
  return (
    includes(dates, date) &&
    (date === 'custom'
      ? from !== undefined && to !== undefined && isValidRange(from, to)
      : from === undefined && to === undefined) &&
    new Set(category).size === category.length &&
    category.every((id) => includes(categoryOrder, id)) &&
    includes(prices, request.price ?? 'any') &&
    includes(times, request.time ?? 'any')
  );
}
export function isValidSearchRequest(request: SearchRequest): boolean {
  return (
    (request.q === undefined || isValidSearchText(request.q)) &&
    isValidFilters(request)
  );
}
// Clients compare this with a response's `query` to match it to their request.
export function searchCriteria(
  request: Pick<
    SearchEventsQuery,
    'q' | 'date' | 'from' | 'to' | 'category' | 'price' | 'time'
  >,
): SearchCriteria {
  return {
    q: request.q === undefined ? null : normalizeSearchText(request.q),
    date: request.date ?? 'any',
    from: request.from ?? null,
    to: request.to ?? null,
    category: categoryOrder.filter((id) => request.category?.includes(id)),
    price: request.price ?? 'any',
    time: request.time ?? 'any',
  };
}
export function parseSearchEventsResponse(
  value: unknown,
): SearchEventsResponse {
  if (!Value.Check(SearchEventsResponseSchema, value))
    throw new Error('Invalid search response');
  const { q, from, to, category } = value.query;
  if (
    value.total < value.items.length ||
    !isValidFilters({
      ...value.query,
      q: undefined,
      from: from ?? undefined,
      to: to ?? undefined,
    }) ||
    (q !== null && (normalizeSearchText(q) !== q || !hasSearchableText(q))) ||
    searchCriteria({ category }).category.join() !== category.join()
  )
    throw new Error('Invalid search response semantics');
  // Reuses the context and event semantic checks of the earlier contracts.
  parseDiscoveryContextResponse({
    area: value.area,
    context: value.context,
    demo: value.demo,
  });
  parseEventsResponse({
    area: value.area,
    items: value.items,
    nextCursor: null,
    demo: value.demo,
  });
  return value;
}
