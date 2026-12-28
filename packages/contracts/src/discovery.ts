import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import {
  AreaIdSchema,
  AreaSchema,
  checkEvents,
  DemoSchema,
  EventsResponseSchema,
  validDate,
  validInstant,
} from './catalog.ts';
const object = { additionalProperties: false };
export const DiscoveryDateSchema = Type.Union([
  Type.Literal('default'),
  Type.Literal('today'),
  Type.Literal('tomorrow'),
  Type.Literal('weekend'),
  Type.Literal('week'),
]);
export type DiscoveryDate = Static<typeof DiscoveryDateSchema>;
export const DiscoveryCategorySchema = Type.Union([
  Type.Literal('music'),
  Type.Literal('market'),
  Type.Literal('art'),
  Type.Literal('outdoors'),
]);
export const DiscoveryCollectionSchema = Type.Union([
  Type.Literal('today'),
  Type.Literal('weekend'),
  Type.Literal('free'),
  Type.Literal('music'),
]);
export type DiscoveryCategory = Static<typeof DiscoveryCategorySchema>;
export type DiscoveryCollection = Static<typeof DiscoveryCollectionSchema>;
export const DiscoveryContextSchema = Type.Object(
  {
    token: Type.String({ minLength: 1, maxLength: 2048 }),
    asOf: Type.String({
      pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$',
    }),
    localDate: Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
  },
  object,
);
export type DiscoveryContext = Static<typeof DiscoveryContextSchema>;
export const DiscoveryContextQuerySchema = Type.Object(
  { areaId: AreaIdSchema },
  object,
);
export const DiscoveryContextResponseSchema = Type.Object(
  { area: AreaSchema, context: DiscoveryContextSchema, demo: DemoSchema },
  object,
);
export type DiscoveryContextResponse = Static<
  typeof DiscoveryContextResponseSchema
>;
export const DiscoveryFiltersSchema = Type.Object(
  {
    date: DiscoveryDateSchema,
    category: Type.Union([DiscoveryCategorySchema, Type.Null()]),
    collection: Type.Union([DiscoveryCollectionSchema, Type.Null()]),
  },
  object,
);
export type DiscoveryFilters = Static<typeof DiscoveryFiltersSchema>;
export const DiscoveryEventsQuerySchema = Type.Object(
  {
    areaId: AreaIdSchema,
    context: Type.String({ minLength: 1, maxLength: 2048 }),
    date: DiscoveryDateSchema,
    category: Type.Optional(DiscoveryCategorySchema),
    collection: Type.Optional(DiscoveryCollectionSchema),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 30, default: 6 })),
    cursor: Type.Optional(Type.String({ minLength: 1, maxLength: 4096 })),
  },
  object,
);
export type DiscoveryEventsQuery = Static<typeof DiscoveryEventsQuerySchema>;
export const DiscoveryEventsResponseSchema = Type.Object(
  {
    ...EventsResponseSchema.properties,
    nextCursor: Type.Union([Type.String({ maxLength: 4096 }), Type.Null()]),
    context: DiscoveryContextSchema,
    filters: DiscoveryFiltersSchema,
  },
  object,
);
export type DiscoveryEventsResponse = Static<
  typeof DiscoveryEventsResponseSchema
>;
// The rules between filters, which the schemas cannot express.
export function isValidDiscoveryFilters(
  filters: Pick<DiscoveryFilters, 'date'> & Partial<DiscoveryFilters>,
): boolean {
  return (
    !(filters.category && filters.collection) &&
    !(
      filters.date !== 'default' &&
      (filters.collection === 'today' || filters.collection === 'weekend')
    )
  );
}
export function checkContext(value: DiscoveryContext, timezone: string) {
  if (
    !validInstant(value.asOf) ||
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(value.asOf)) !== value.localDate
  )
    throw new Error('Invalid discovery context');
}
export function parseDiscoveryContextResponse(
  value: unknown,
): DiscoveryContextResponse {
  if (
    !Value.Check(DiscoveryContextResponseSchema, value) ||
    !validDate(value.demo.referenceDate)
  )
    throw new Error('Invalid discovery context response');
  checkContext(value.context, value.area.timezone);
  return value;
}
export function parseDiscoveryEventsResponse(
  value: unknown,
): DiscoveryEventsResponse {
  if (
    !Value.Check(DiscoveryEventsResponseSchema, value) ||
    !isValidDiscoveryFilters(value.filters)
  )
    throw new Error('Invalid discovery events response');
  checkContext(value.context, value.area.timezone);
  checkEvents(value);
  return value;
}
