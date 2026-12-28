import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Value } from '@sinclair/typebox/value';
import {
  DiscoveryEventsQuerySchema,
  isValidDiscoveryFilters,
  parseDiscoveryContextResponse,
  parseDiscoveryEventsResponse,
} from './discovery.ts';
import { parseEventsResponse } from './catalog.ts';
import { area, context, demo, event } from './test-fixtures.ts';
const response = {
  area,
  context,
  demo,
  items: [event],
  nextCursor: null,
  filters: { date: 'default', category: null, collection: null },
};
test('discovery responses are strict and their context is consistent', () => {
  assert.deepEqual(parseDiscoveryContextResponse({ area, context, demo }), {
    area,
    context,
    demo,
  });
  assert.deepEqual(parseDiscoveryEventsResponse(response), response);
  assert.throws(() => parseEventsResponse(response));
  for (const change of [
    { localDate: '2026-09-19' },
    // JavaScript would read this impossible day as 2 March.
    { asOf: '2026-02-30T07:00:00.000Z', localDate: '2026-03-02' },
    { extra: true },
  ])
    assert.throws(() =>
      parseDiscoveryContextResponse({
        area,
        demo,
        context: { ...context, ...change },
      }),
    );
  for (const filters of [
    { date: 'today', category: null, collection: 'today' },
    { date: 'default', category: 'art', collection: 'free' },
    { date: 'bad', category: null, collection: null },
    { date: 'default', category: 'bad', collection: null },
  ])
    assert.throws(() => parseDiscoveryEventsResponse({ ...response, filters }));
  assert.throws(() =>
    parseDiscoveryEventsResponse({
      ...response,
      items: [{ ...event, areaId: 'other' }],
    }),
  );
  for (const date of ['default', 'today', 'tomorrow', 'weekend', 'week'])
    assert.ok(
      Value.Check(DiscoveryEventsQuerySchema, {
        areaId: 'coacalco',
        context: 'opaque',
        date,
      }),
    );
  for (const bad of [
    { date: 'bad' },
    { category: 'bad' },
    { collection: 'bad' },
    { limit: 31 },
    { limit: 0 },
    { unexpected: 1 },
  ])
    assert.equal(
      Value.Check(DiscoveryEventsQuerySchema, {
        areaId: 'coacalco',
        context: 'opaque',
        date: 'default',
        ...bad,
      }),
      false,
    );
  assert.equal(
    isValidDiscoveryFilters({ date: 'default', collection: 'today' }),
    true,
  );
  assert.equal(
    isValidDiscoveryFilters({ date: 'today', collection: 'music' }),
    true,
  );
  assert.equal(
    isValidDiscoveryFilters({ date: 'today', collection: 'weekend' }),
    false,
  );
});
