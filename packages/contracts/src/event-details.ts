import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import {
  AreaSchema,
  DemoSchema,
  EventSummarySchema,
  parseEventsResponse,
  validInstant,
} from './catalog.ts';

const object = { additionalProperties: false };
// Colons preserve the established demo:<area>:<index> catalog identities.
const EventIdSchema = Type.String({
  minLength: 1,
  maxLength: 160,
  pattern: '^[a-zA-Z0-9][a-zA-Z0-9_:-]{0,159}$',
});
export const EventIdParamsSchema = Type.Object(
  { eventId: EventIdSchema },
  object,
);
// With 160-character IDs, 50 keep the request line within 8.3 KB.
export const EVENT_DETAILS_BATCH_LIMIT = 50;
export const EventDetailsBatchQuerySchema = Type.Object(
  {
    id: Type.Array(EventIdSchema, {
      minItems: 1,
      maxItems: EVENT_DETAILS_BATCH_LIMIT,
      uniqueItems: true,
    }),
  },
  object,
);
export const EventDetailsSchema = Type.Object(
  {
    endsAt: Type.Union([
      Type.Null(),
      Type.String({
        pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$',
      }),
    ]),
    description: Type.Union([
      Type.Null(),
      Type.String({ minLength: 1, maxLength: 20000 }),
    ]),
    address: Type.Union([
      Type.Null(),
      Type.String({ minLength: 1, maxLength: 1000 }),
    ]),
    externalUrl: Type.Union([
      Type.Null(),
      Type.String({ minLength: 1, maxLength: 2048, pattern: '^https://' }),
    ]),
  },
  object,
);
export const EventDetailsResponseSchema = Type.Object(
  {
    event: EventSummarySchema,
    area: AreaSchema,
    demo: DemoSchema,
    details: EventDetailsSchema,
  },
  object,
);
export const EventDetailsBatchResponseSchema = Type.Object(
  {
    items: Type.Array(EventDetailsResponseSchema),
    missing: Type.Array(EventIdSchema, {
      description:
        'Requested IDs that the catalog does not have. A requested ID in neither list could not be read.',
    }),
  },
  object,
);
export type EventDetailsBatchResponse = Static<
  typeof EventDetailsBatchResponseSchema
>;
const BatchEnvelopeSchema = Type.Object(
  { items: Type.Array(Type.Unknown()), missing: Type.Array(Type.String()) },
  object,
);
export type EventDetails = Static<typeof EventDetailsSchema>;
export type EventDetailsResponse = Static<typeof EventDetailsResponseSchema>;
export function parseEventDetailsResponse(
  value: unknown,
): EventDetailsResponse {
  if (!Value.Check(EventDetailsResponseSchema, value))
    throw new Error('Invalid event details response');
  parseEventsResponse({
    area: value.area,
    items: [value.event],
    demo: value.demo,
    nextCursor: null,
  });
  if (!Value.Check(EventIdParamsSchema, { eventId: value.event.id }))
    throw new Error('Invalid event ID');
  const { endsAt, description, address, externalUrl } = value.details;
  if (
    (description !== null && !description.trim()) ||
    (address !== null && !address.trim())
  )
    throw new Error('Invalid detail text');
  if (
    endsAt !== null &&
    (!validInstant(endsAt) ||
      value.event.schedule.kind !== 'exact' ||
      Date.parse(endsAt) <= Date.parse(value.event.schedule.startsAt))
  )
    throw new Error('Invalid event end');
  if (externalUrl !== null) {
    const url = new URL(externalUrl);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      /[\\\s]/.test(externalUrl) ||
      (value.demo.isDemo && externalUrl !== 'https://example.org/')
    )
      throw new Error('Invalid external event URL');
  }
  return value;
}

/**
 * Keeps the valid items that were asked for. An invalid one is left out, like
 * an event that the server could not read, so that it does not cost the others.
 */
export function parseEventDetailsBatchResponse(
  value: unknown,
  ids: readonly string[],
): EventDetailsBatchResponse {
  if (!Value.Check(BatchEnvelopeSchema, value))
    throw new Error('Invalid event details batch response');
  const waiting = new Set(ids);
  const items: EventDetailsResponse[] = [];
  for (const candidate of value.items) {
    try {
      const item = parseEventDetailsResponse(candidate);
      if (waiting.delete(item.event.id)) items.push(item);
    } catch {
      // The caller sees that this ID was not answered.
    }
  }
  return { items, missing: value.missing.filter((id) => waiting.delete(id)) };
}
