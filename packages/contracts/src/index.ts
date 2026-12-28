import { Type } from '@sinclair/typebox';
export const HealthSchema = Type.Object(
  { status: Type.Literal('ok') },
  { additionalProperties: false },
);
export const ErrorSchema = Type.Object(
  {
    error: Type.Object(
      { code: Type.String(), message: Type.String() },
      { additionalProperties: false },
    ),
  },
  { additionalProperties: false },
);
export * from './catalog.ts';

export * from './discovery.ts';
export * from './event-details.ts';
export * from './search.ts';
