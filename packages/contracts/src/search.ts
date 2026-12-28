import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import {
  AreaIdSchema,
  checkEvents,
  EventsResponseSchema,
  validDate,
} from './catalog.ts';
import {
  checkContext,
  DiscoveryCategorySchema,
  DiscoveryContextSchema,
} from './discovery.ts';

const object = { additionalProperties: false };
const categoryOrder = DiscoveryCategorySchema.anyOf.map((id) => id.const);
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
function choice<Option extends string>(
  values: readonly Option[],
  options?: { default: NoInfer<Option> },
) {
  return Type.Union(
    values.map((value) => Type.Literal(value)),
    options,
  );
}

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
export function isValidSearchText(value: string): boolean {
  const letters = normalizeSearchText(value).replaceAll(' ', '');
  return Array.from(value).length <= 80 && Array.from(letters).length >= 2;
}

const isoDate = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const categories = Type.Array(DiscoveryCategorySchema, {
  uniqueItems: true,
  maxItems: categoryOrder.length,
});
export const SearchEventsQuerySchema = Type.Object(
  {
    areaId: AreaIdSchema,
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
    date: choice(dates),
    from: Type.Union([isoDate, Type.Null()]),
    to: Type.Union([isoDate, Type.Null()]),
    category: categories,
    price: choice(prices),
    time: choice(times),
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

export type SearchRequest = Pick<
  SearchEventsQuery,
  'q' | 'date' | 'from' | 'to' | 'category' | 'price' | 'time'
>;
// A custom range counts both ends and spans at most one leap year of days.
function isValidRange(from: string, to: string): boolean {
  if (!validDate(from) || !validDate(to)) return false;
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  return days >= 1 && days <= 366;
}
// The rules that the query schema cannot express.
export function isValidSearchRequest(request: SearchRequest): boolean {
  const { q, date, from, to } = request;
  return (
    (q === undefined || isValidSearchText(q)) &&
    (date === 'custom'
      ? from !== undefined && to !== undefined && isValidRange(from, to)
      : from === undefined && to === undefined)
  );
}
// Clients compare this with a response's `query` to match it to their request.
export function searchCriteria(request: SearchRequest): SearchCriteria {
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
  if (value.total < value.items.length)
    throw new Error('Invalid search response semantics');
  checkContext(value.context, value.area.timezone);
  checkEvents(value);
  return value;
}
