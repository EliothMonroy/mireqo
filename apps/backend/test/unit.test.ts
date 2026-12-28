import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import {
  AreaSchema,
  ErrorSchema,
  HealthSchema,
  ScheduleSchema,
} from '@mireqo/contracts';
import type { Catalog } from '../src/catalog.ts';
import { CatalogError } from '../src/catalog-model.ts';
import { createApp } from '../src/app.ts';
import {
  connect,
  defaultTimeouts,
  ready,
  type Database,
} from '../src/db/database.ts';
import { createSigner } from '../src/signing.ts';
import { fakePostgres } from './fake-postgres.ts';
import { ESLint } from 'eslint';
import {
  DummyDriver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  sql,
} from 'kysely';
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
  assert.equal(
    localDate(new Date('2027-01-01T05:59:59.999Z'), 'America/Mexico_City'),
    '2026-12-31',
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
  assert.deepEqual(dateRange('2026-12-31', 'tomorrow'), {
    start: '2027-01-01',
    end: '2027-01-01',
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

test('readiness asks the database once', async () => {
  const statements: string[] = [];
  const db = new Kysely<Database>({
    dialect: {
      createAdapter: () => new PostgresAdapter(),
      createDriver: () => new DummyDriver(),
      createIntrospector: (kysely) => new PostgresIntrospector(kysely),
      createQueryCompiler: () => new PostgresQueryCompiler(),
    },
    log({ query }) {
      statements.push(query.sql);
    },
  });
  await ready(db);
  assert.equal(statements.length, 1, statements.join('\n'));
});

test('a lost database connection is reported and the next query connects again', async (t) => {
  const server = await fakePostgres();
  const db = connect(server.url);
  const report = t.mock.method(console, 'error', () => {});
  const reports = () => report.mock.calls.map((call) => call.arguments);
  const query = () => sql`select 'private value'`.execute(db);
  try {
    // While the connection waits in the pool, where only an event tells of it.
    await query();
    server.drop();
    const limit = Date.now() + 5000;
    while (!reports().length && Date.now() < limit)
      await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(reports().length, 1);
    await query();
    // While a query runs.
    server.state.hold = true;
    const held = server.heldQuery();
    const refused = assert.rejects(query());
    await held;
    server.drop();
    await refused;
    assert.equal(reports().length, 2);
    server.state.hold = false;
    await query();
    for (const [line] of reports()) {
      assert.match(String(line), /DATABASE_CONNECTION_LOST/);
      assert.doesNotMatch(
        String(line),
        /private value|:secret|someone|127\.0\.0\.1/,
      );
    }
  } finally {
    await db.destroy();
    await server.close();
  }
});

test('an idle database connection is kept for a minute, then closed', async (t) => {
  const server = await fakePostgres();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const db = connect(server.url);
  try {
    await sql`select 1`.execute(db);
    t.mock.timers.tick(59_999);
    await sql`select 1`.execute(db);
    assert.equal(server.accepted(), 1);
    t.mock.timers.tick(60_000);
    await sql`select 1`.execute(db);
    assert.equal(server.accepted(), 2);
  } finally {
    await db.destroy();
    await server.close();
  }
});

test('a connection that stops answering costs one request, a canceled query none', async (t) => {
  const server = await fakePostgres();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const report = t.mock.method(console, 'error', () => {});
  const db = connect(server.url);
  const query = () => sql`select 1`.execute(db);
  try {
    server.state.cancel = true;
    await assert.rejects(query(), { code: '57014' });
    server.state.cancel = false;
    await query();
    assert.equal(server.accepted(), 1);
    server.state.hold = true;
    const held = server.heldQuery();
    const refused = assert.rejects(query(), /timeout/);
    await held;
    t.mock.timers.tick(defaultTimeouts.query_timeout);
    await refused;
    t.mock.timers.reset();
    server.state.hold = false;
    await query();
    assert.equal(server.accepted(), 2);
    assert.equal(report.mock.callCount(), 0);
  } finally {
    await db.destroy();
    await server.close();
  }
});

// What the API writes to its log while it answers the requests.
async function logOf(
  requests: [path: string, status: number][],
  catalog?: Catalog,
  checkReady = async () => {},
) {
  const lines: string[] = [];
  const app = await createApp(
    checkReady,
    { level: 'info', stream: { write: (line: string) => lines.push(line) } },
    catalog,
  );
  try {
    for (const [path, status] of requests)
      assert.equal((await app.inject(path)).statusCode, status, path);
  } finally {
    await app.close();
  }
  return lines.map((line) => JSON.parse(line));
}
const catalogPaths = [
  '/v1/areas',
  '/v1/events/a',
  '/v1/event-details?id=a',
  '/v1/discovery/context?areaId=a',
  '/v1/discovery/events?areaId=a&context=c&date=today',
  '/v1/search/events?areaId=a&context=c',
];
test('the cause of every 503 is logged without private values', async () => {
  function readRow(): never {
    throw Object.assign(
      new Error('row 7: private value\nat postgres://u:p@h'),
      {
        code: '42P01',
      },
    );
  }
  const catalog = new Proxy({} as Catalog, {
    get: () => async () => readRow(),
  });
  const paths = [...catalogPaths, '/v1/ready'];
  const logged = await logOf(
    paths.map((path) => [path, 503]),
    catalog,
    async () => readRow(),
  );
  assert.equal(logged.length, paths.length);
  for (const [index, entry] of logged.entries()) {
    assert.equal(
      entry.code,
      paths[index] === '/v1/ready' ? 'NOT_READY' : 'CATALOG_UNAVAILABLE',
    );
    assert.equal(entry.error.name, 'Error');
    assert.equal(entry.error.code, '42P01');
    assert.match(entry.error.at[0], /readRow/);
    assert.doesNotMatch(JSON.stringify(entry), /private value|postgres:/);
  }
  // Refusals are the caller's own mistake.
  const refusing = {
    areas: async () => {
      throw new CatalogError(404, 'AREA_NOT_FOUND', 'Area not found');
    },
  } as unknown as Catalog;
  assert.deepEqual(await logOf([['/v1/areas', 404]], refusing), []);
});

test('requests that Fastify refuses itself get the common error format', async () => {
  const app = await createApp(async () => {});
  try {
    for (const [request, status, code] of [
      ['/v1/events/%zz', 400, 'INVALID_REQUEST'],
      ['/v1/events/' + 'a'.repeat(2049), 414, 'INVALID_REQUEST'],
      [
        {
          method: 'POST',
          url: '/v1/areas',
          payload: { text: 'x'.repeat(1100000) },
        },
        413,
        'INVALID_REQUEST',
      ],
    ] as const) {
      const reply = await app.inject(request);
      assert.equal(reply.statusCode, status);
      assert.deepEqual(reply.json(), {
        error: { code, message: 'Invalid request' },
      });
    }
  } finally {
    await app.close();
  }
});

// PostgreSQL text cannot hold NUL, so it must be rejected before the query.
test('an area ID with a NUL character is a bad request on every route', async () => {
  const requests = catalogPaths
    .filter((path) => path.includes('areaId'))
    .map((path): [string, number] => [
      path.replace('areaId=a', 'areaId=a%00'),
      400,
    ]);
  assert.equal(requests.length, 3);
  await logOf(requests, {} as Catalog);
});

test('the database command tells why it failed, but not where it connects', () => {
  const run = (url: string, ...args: string[]) => {
    const { status, stderr } = spawnSync(
      process.execPath,
      ['src/db/cli.ts', ...args],
      { env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' },
    );
    assert.equal(status, 1);
    return stderr;
  };
  assert.match(
    run(developmentUrl, 'seed-demo', '2026-02-30'),
    /Reference date must be a valid ISO calendar date/,
  );
  assert.match(run(developmentUrl, 'other'), /Expected migrate or seed-demo/);
  // Nothing listens on port 1.
  const refused = run(
    'postgres://someone:secret@127.0.0.1:1/anything',
    'migrate',
  );
  assert.match(refused, /ECONNREFUSED/);
  assert.doesNotMatch(refused, /someone|secret|127\.0\.0\.1/);
});

test('lint refuses imports from the mobile app', async () => {
  const linter = new ESLint();
  for (const [file, path, count] of [
    ['src/a.ts', '../../mobile/src/domain/x.ts', 1],
    ['test/a.ts', '../../mobile/src/domain/x.ts', 1],
    ['src/db/a.ts', '../../../mobile/src/domain/x.ts', 1],
    ['src/a.ts', '../../../apps/mobile/x.ts', 1],
    ['src/a.ts', '@mireqo/mobile', 1],
    ['src/a.ts', '@mireqo/contracts', 0],
  ] as const) {
    const [result] = await linter.lintText(`import '${path}';\n`, {
      filePath: file,
    });
    assert.equal(result!.messages.length, count, `${file} ${path}`);
  }
});

test('a token is read only as its own signer wrote it', () => {
  const signer = createSigner();
  const token = signer.sign({ type: 'context' });
  assert.deepEqual(signer.read(token), { type: 'context' });
  const [payload, signature] = token.split('.');
  for (const bad of [
    '',
    '.',
    payload!,
    `${payload}.`,
    `.${signature}`,
    `${token}.`,
    `${token}.x`,
    `${payload}x.${signature}`,
    createSigner().sign({ type: 'context' }),
  ])
    assert.throws(() => signer.read(bad), { statusCode: 400 }, bad);
});
