import { defaultTimeouts } from '../src/db/database.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import {
  AreaSchema,
  ErrorSchema,
  HealthSchema,
  ScheduleSchema,
} from '@mireqo/contracts';
import type { Catalog } from '../src/catalog.ts';
import { createApp } from '../src/app.ts';
import {
  config,
  requireTestTarget,
  testUrl,
  developmentUrl,
} from '../src/config.ts';
test('API schemas, errors, docs and database-independent liveness', async () => {
  const app = await createApp(async () => {
    throw new Error('password=secret SQL');
  });
  app.post(
    '/test',
    { schema: { body: Type.Object({ name: Type.String() }) } },
    async () => ({}),
  );
  app.get('/explode', async () => {
    throw new Error('secret SQL');
  });
  try {
    const health = await app.inject('/v1/health');
    assert.equal(health.statusCode, 200);
    assert.ok(Value.Check(HealthSchema, health.json()));
    const readiness = await app.inject('/v1/ready');
    assert.equal(readiness.statusCode, 503);
    assert.ok(Value.Check(ErrorSchema, readiness.json()));
    assert.doesNotMatch(readiness.body, /password|secret|SQL/);
    assert.deepEqual((await app.inject('/missing')).json(), {
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
    const invalid = await app.inject({
      method: 'POST',
      url: '/test',
      payload: {},
    });
    assert.equal(invalid.statusCode, 400);
    assert.deepEqual(invalid.json(), {
      error: { code: 'INVALID_REQUEST', message: 'Invalid request' },
    });
    assert.ok(Value.Check(ErrorSchema, invalid.json()));
    const error = await app.inject('/explode');
    assert.equal(error.statusCode, 500);
    assert.ok(Value.Check(ErrorSchema, error.json()));
    assert.doesNotMatch(error.body, /secret|SQL/);
    const spec = (await app.inject('/v1/openapi.json')).json();
    assert.deepEqual(
      spec.paths['/v1/health'].get.responses['200'].content['application/json']
        .schema.properties.status.enum,
      ['ok'],
    );
  } finally {
    await app.close();
  }
});
test('the details batch accepts 1 to 50 valid IDs, also the longest ones', async () => {
  const asked: string[][] = [];
  const catalog = {
    eventDetailsBatch: async (ids: string[]) => {
      asked.push(ids);
      return { items: [], missing: ids };
    },
  } as unknown as Catalog;
  const app = await createApp(async () => {}, false, catalog);
  const path = (ids: string[]) =>
    `/v1/event-details?${ids.map((id) => `id=${id}`).join('&')}`;
  try {
    const longest = Array.from({ length: 51 }, (_, index) =>
      `demo:${index}:`.padEnd(160, 'x'),
    );
    // A real socket, because Node limits the size of a request's headers.
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const reply = await fetch(address + path(longest.slice(0, 50)));
    assert.equal(reply.status, 200);
    assert.deepEqual(await reply.json(), {
      items: [],
      missing: longest.slice(0, 50),
    });
    assert.equal((await app.inject(path(['one']))).statusCode, 200);
    assert.deepEqual(asked, [longest.slice(0, 50), ['one']]);
    for (const bad of [
      '/v1/event-details',
      '/v1/event-details?id=',
      path(longest),
      path(['a', 'a']),
      path(['a', 'b%2Fc']),
      path(['a:b', 'a%3Ab']),
      path(['a%0A']),
      path(['a']) + '&extra=1',
    ]) {
      const refused = await app.inject(bad);
      assert.equal(refused.statusCode, 400, bad);
      assert.equal(refused.json().error.code, 'INVALID_REQUEST');
    }
    assert.equal(asked.length, 2);
    const route = (await app.inject('/v1/openapi.json')).json().paths[
      '/v1/event-details'
    ].get;
    assert.equal(route.parameters[0].schema.maxItems, 50);
    for (const status of ['200', '400', '503'])
      assert.ok(route.responses[status]);
  } finally {
    await app.close();
  }
  const broken = await createApp(async () => {}, false);
  try {
    const reply = await broken.inject(path(['a']));
    assert.equal(reply.statusCode, 503);
    assert.equal(reply.json().error.code, 'CATALOG_UNAVAILABLE');
  } finally {
    await broken.close();
  }
});
test('configuration and destructive test-target guard reject unsafe input', () => {
  assert.equal(requireTestTarget(testUrl), testUrl);
  for (const url of [
    developmentUrl,
    testUrl.replace('127.0.0.1', 'example.com'),
    testUrl + '?host=evil',
    testUrl.replace('/mireqo_test', '/other'),
  ])
    assert.throws(() => requireTestTarget(url));
  for (const env of [
    { PORT: '0' },
    { PORT: 'x' },
    { WORKER_FIXTURE: 'live' },
    { DATABASE_URL: 'https://x/y' },
  ])
    assert.throws(() => config(env));
});

test('relative calendar ranges use selected-area dates and calendar boundaries', async () => {
  const { dateRange, localDate } = await import('../src/discovery-date.ts');
  assert.equal(
    localDate(new Date('2026-09-19T05:59:59.999Z'), 'America/Mexico_City'),
    '2026-09-18',
  );
  assert.equal(
    localDate(new Date('2026-09-19T06:00:00.000Z'), 'America/Mexico_City'),
    '2026-09-19',
  );
  for (const [date, start, end] of [
    ['2026-09-14', '2026-09-19', '2026-09-20'],
    ['2026-09-18', '2026-09-19', '2026-09-20'],
    ['2026-09-19', '2026-09-19', '2026-09-20'],
    ['2026-09-20', '2026-09-20', '2026-09-20'],
    ['2026-12-31', '2027-01-02', '2027-01-03'],
  ] as const)
    assert.deepEqual(dateRange(date, 'weekend'), { start, end });
  assert.deepEqual(dateRange('2024-02-28', 'tomorrow'), {
    start: '2024-02-29',
    end: '2024-02-29',
  });
  assert.deepEqual(dateRange('2024-02-29', 'tomorrow'), {
    start: '2024-03-01',
    end: '2024-03-01',
  });
  assert.deepEqual(dateRange('2026-12-31', 'week'), {
    start: '2026-12-31',
    end: '2027-01-03',
  });
  assert.deepEqual(dateRange('2026-09-20', 'week'), {
    start: '2026-09-20',
    end: '2026-09-20',
  });
  assert.equal(dateRange('2026-09-18', 'default'), null);
});

test('search date ranges cross week, month and year boundaries', async () => {
  const { searchDateRange } = await import('../src/discovery-date.ts');
  for (const [today, start, end] of [
    // Monday and Sunday of one week share the following week.
    ['2026-09-14', '2026-09-21', '2026-09-27'],
    ['2026-09-20', '2026-09-21', '2026-09-27'],
    ['2026-09-21', '2026-09-28', '2026-10-04'],
    ['2026-12-24', '2026-12-28', '2027-01-03'],
    ['2026-12-31', '2027-01-04', '2027-01-10'],
    ['2024-02-22', '2024-02-26', '2024-03-03'],
  ] as const)
    assert.deepEqual(
      searchDateRange(today, { date: 'next-week', from: null, to: null }),
      { start, end },
      today,
    );
  assert.deepEqual(
    searchDateRange('2026-09-18', {
      date: 'custom',
      from: '2026-12-31',
      to: '2027-01-01',
    }),
    { start: '2026-12-31', end: '2027-01-01' },
  );
  assert.deepEqual(
    searchDateRange('2026-12-31', { date: 'week', from: null, to: null }),
    { start: '2026-12-31', end: '2027-01-03' },
  );
  assert.equal(
    searchDateRange('2026-09-18', { date: 'any', from: null, to: null }),
    null,
  );
});

// order_key holds the date in the event's time zone, and date filters compare it
// with dates in the area's. Supporting a second zone means changing that first.
test('events and areas share the one time zone that date filters rely on', () => {
  const area = {
    id: 'a',
    name: 'A',
    administrativeContext: 'A',
    kind: 'city',
    country: 'MX',
  };
  const dateOnly = { kind: 'date-only', date: '2026-09-18' };
  const exact = { kind: 'exact', startsAt: '2026-09-18T12:00:00Z' };
  for (const [timezone, accepted] of [
    ['America/Mexico_City', true],
    ['America/Tijuana', false],
  ] as const) {
    assert.equal(Value.Check(AreaSchema, { ...area, timezone }), accepted);
    for (const schedule of [dateOnly, exact])
      assert.equal(
        Value.Check(ScheduleSchema, { ...schedule, timezone }),
        accepted,
      );
  }
});

test('time-of-day windows divide the whole day', async () => {
  const { hoursOfDay } = await import('../src/discovery-date.ts');
  assert.deepEqual(hoursOfDay('morning'), [5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(hoursOfDay('afternoon'), [12, 13, 14, 15, 16, 17]);
  assert.deepEqual(hoursOfDay('evening'), [18, 19, 20, 21]);
  assert.deepEqual(hoursOfDay('night'), [22, 23, 0, 1, 2, 3, 4]);
});
test('the API and worker give up on a slow database quickly by default', () => {
  assert.deepEqual(defaultTimeouts, {
    connectionTimeoutMillis: 1500,
    statement_timeout: 2000,
    query_timeout: 2500,
  });
});
