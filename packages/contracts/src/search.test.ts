import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Value } from '@sinclair/typebox/value';
import {
  isValidSearchRequest,
  isValidSearchText,
  normalizeSearchText,
  parseSearchEventsResponse,
  searchCriteria,
  SearchEventsQuerySchema,
} from './search.ts';
import { area, context, demo, event } from './test-fixtures.ts';

test('query text ignores case, accents and punctuation', () => {
  for (const [input, expected] of [
    ['  Música   EN vivo! ', 'musica en vivo'],
    ['Niño', 'nino'],
    ['Tultitla\u0301n', 'tultitlan'],
    ["rock'n'roll_2026", 'rock n roll 2026'],
    ['100% \\ (a|b)*', '100 a b'],
    ['ΟΔΟΣ Жар 東京 한글', 'οδοσ жар 東京 한글'],
    ['İstanbul', 'istanbul'],
    // Only ASCII digits count, matching the database rule.
    ['٤٢ ４２ ½', ''],
  ] as const)
    assert.equal(normalizeSearchText(input), expected, input);
});

test('query text needs two letters or digits within 80 characters', () => {
  for (const valid of ['ab', 'a b', '42', 'ñu', '한글', 'x'.repeat(80)])
    assert.ok(isValidSearchText(valid), valid);
  for (const invalid of [
    '',
    ' ',
    'a',
    'á',
    'a!',
    'a\u0301',
    '%_',
    '한',
    'x'.repeat(81),
  ])
    assert.equal(isValidSearchText(invalid), false, invalid);
});

test('dates require a bounded custom range, or none', () => {
  assert.ok(isValidSearchRequest({}));
  for (const date of [
    'any',
    'today',
    'tomorrow',
    'weekend',
    'week',
    'next-week',
  ] as const)
    assert.ok(isValidSearchRequest({ date }), date);
  for (const [from, to] of [
    ['2026-09-18', '2026-09-18'],
    ['2026-12-31', '2027-01-01'],
    ['2026-01-01', '2027-01-01'],
  ])
    assert.ok(isValidSearchRequest({ date: 'custom', from, to }), from);
  for (const invalid of [
    { q: 'a' },
    { date: 'custom' },
    { date: 'custom', from: '2026-09-18' },
    { date: 'custom', to: '2026-09-18' },
    { date: 'custom', from: '2026-09-19', to: '2026-09-18' },
    { date: 'custom', from: '2026-02-30', to: '2026-03-01' },
    { date: 'custom', from: '2026-03-01', to: '2026-3-02' },
    // 367 calendar days, counting both ends.
    { date: 'custom', from: '2024-01-01', to: '2025-01-01' },
    { date: 'today', from: '2026-09-18' },
    { to: '2026-09-18' },
  ] as const)
    assert.equal(isValidSearchRequest(invalid), false, JSON.stringify(invalid));
  const base = { areaId: 'coacalco', context: 'opaque' };
  assert.ok(Value.Check(SearchEventsQuerySchema, base));
  for (const bad of [
    { q: 'x'.repeat(81) },
    { date: 'default' },
    { category: ['music', 'music'] },
    { category: ['sport'] },
    { price: 'cheap' },
    { time: 'noon' },
    { limit: 31 },
    { collection: 'free' },
  ])
    assert.equal(
      Value.Check(SearchEventsQuerySchema, { ...base, ...bad }),
      false,
      JSON.stringify(bad),
    );
});

test('criteria fill defaults and order categories stably', () => {
  assert.deepEqual(searchCriteria({}), {
    q: null,
    date: 'any',
    from: null,
    to: null,
    category: [],
    price: 'any',
    time: 'any',
  });
  assert.deepEqual(
    searchCriteria({ q: ' ÁRT! ', category: ['outdoors', 'music'] }),
    {
      q: 'art',
      date: 'any',
      from: null,
      to: null,
      category: ['music', 'outdoors'],
      price: 'any',
      time: 'any',
    },
  );
});

test('search responses are parsed strictly', () => {
  const response = {
    area,
    context,
    demo,
    items: [event],
    nextCursor: null,
    total: 1,
    query: searchCriteria({ q: 'demo', category: ['art', 'music'] }),
  };
  assert.deepEqual(parseSearchEventsResponse(response), response);
  for (const change of [
    { total: 0 },
    { total: 1.5 },
    { extra: true },
    { items: [{ ...response.items[0], areaId: 'other' }] },
    { context: { ...response.context, localDate: '2026-09-19' } },
    { query: { ...response.query, q: 1 } },
  ])
    assert.throws(
      () => parseSearchEventsResponse({ ...response, ...change }),
      JSON.stringify(change),
    );
});
