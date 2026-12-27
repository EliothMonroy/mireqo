import { getAreas, request } from './catalog';
import { getEventDetails, getEventDetailsBatch } from './event-details';
import { tick } from '../test/reminders-fixtures';

type Sent = {
  signal: AbortSignal;
  headers: (status?: number) => void;
  body: (value: unknown) => void;
  fail: () => void;
};
/** A network whose answers arrive when the test says so. */
function network() {
  const sent: Sent[] = [];
  globalThis.fetch = jest.fn(
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((resolve, reject) => {
        let body = (_: unknown) => {};
        let failBody = (_: Error) => {};
        const content = new Promise((done, fail) => {
          body = done;
          failBody = fail;
        });
        content.catch(() => {});
        const fail = (message: string) => {
          reject(new Error(message));
          failBody(new Error(message));
        };
        signal.addEventListener('abort', () => fail('native cancelled'));
        sent.push({
          signal,
          headers: (status = 200) =>
            resolve({ ok: status === 200, status, json: () => content }),
          body: (value) => body(value),
          fail: () => fail('connection lost'),
        });
      }),
  ) as unknown as typeof fetch;
  return sent;
}
function watch(promise: Promise<unknown>) {
  const state: { value?: unknown; error?: any } = {};
  promise.then(
    (value) => (state.value = value),
    (error) => (state.error = error),
  );
  return state;
}
async function settle() {
  for (let i = 0; i < 5; i++) await tick();
}
async function pass(seconds: number) {
  await settle();
  jest.advanceTimersByTime(seconds * 1000);
  await settle();
}
const unreachable = {
  code: 'UNAVAILABLE',
  message: 'We could not reach the event catalog. Please try again.',
};
const originalFetch = globalThis.fetch;
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate'] });
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.useRealTimers();
});
/** A finished request keeps no timer and no listener on the caller's signal. */
const nothingLeft = () => expect(jest.getTimerCount()).toBe(0);

test('an answer within 8 seconds is asked for once', async () => {
  const sent = network();
  const result = watch(request('/v1/areas'));
  await pass(7);
  sent[0]!.headers();
  sent[0]!.body('first');
  await settle();
  expect(result.value).toBe('first');
  nothingLeft();
  await pass(60);
  expect(sent).toHaveLength(1);
});

test('a lost answer is asked for once more after 8 seconds, with the same GET', async () => {
  const sent = network();
  const result = watch(request('/v1/areas'));
  await pass(7);
  expect(sent).toHaveLength(1);
  await pass(1);
  expect(sent).toHaveLength(2);
  const [first, second] = (globalThis.fetch as jest.Mock).mock.calls;
  expect(second[0]).toBe(first[0]);
  // No method and no body: a GET.
  expect(Object.keys(second[1])).toEqual(['signal']);
  sent[1]!.headers();
  sent[1]!.body('second');
  await settle();
  expect(result.value).toBe('second');
  expect(sent[0]!.signal.aborted).toBe(true);
  nothingLeft();
});

test('once the first request is being answered, the repeat is cancelled', async () => {
  const sent = network();
  const result = watch(request('/v1/areas'));
  await pass(9);
  sent[0]!.headers();
  await settle();
  // A slow link has to carry one body only, as without the repeat.
  expect(sent[1]!.signal.aborted).toBe(true);
  expect(sent[0]!.signal.aborted).toBe(false);
  sent[0]!.body('first');
  await settle();
  expect(result.value).toBe('first');
  nothingLeft();
});

test('the repeat wins only with a complete answer', async () => {
  for (const winner of [0, 1]) {
    const sent = network();
    const result = watch(request('/v1/areas'));
    await pass(8);
    sent[1]!.headers();
    await settle();
    expect(sent[0]!.signal.aborted).toBe(false);
    sent[winner]!.headers();
    sent[winner]!.body(winner);
    await settle();
    expect(result.value).toBe(winner);
    expect(sent[1 - winner]!.signal.aborted).toBe(true);
    nothingLeft();
  }
});

test('two answers in the same moment give one result', async () => {
  const sent = network();
  const result = watch(request('/v1/areas'));
  await pass(8);
  sent[0]!.headers();
  sent[1]!.headers();
  sent[0]!.body('first');
  sent[1]!.body('second');
  await settle();
  expect(result.value).toBe('first');
  expect(sent[0]!.signal.aborted).toBe(false);
  nothingLeft();
});

test('without any answer it ends at 30 seconds, after two requests', async () => {
  const sent = network();
  const result = watch(request('/v1/areas'));
  await pass(29);
  expect(result.error).toBeUndefined();
  await pass(1);
  expect(result.error).toMatchObject(unreachable);
  expect(sent.map(({ signal }) => signal.aborted)).toEqual([true, true]);
  nothingLeft();
});

test('a slow body is not asked for again, but has to end within the 30 seconds', async () => {
  const sent = network();
  const slow = watch(request('/v1/areas'));
  const stalled = watch(request('/v1/areas'));
  await pass(1);
  sent[0]!.headers();
  sent[1]!.headers();
  await pass(28);
  expect(sent).toHaveLength(2);
  sent[0]!.body('slow');
  await settle();
  expect(slow.value).toBe('slow');
  await pass(1);
  expect(stalled.error).toMatchObject(unreachable);
  expect(sent[1]!.signal.aborted).toBe(true);
  nothingLeft();
});

test.each([
  [400, 'INVALID_REQUEST'],
  [403, 'UNAVAILABLE'],
  [404, 'NOT_FOUND'],
])('the refusal %i is final, from either attempt', async (status, code) => {
  for (const [seconds, by] of [
    [1, 0],
    [9, 0],
    [9, 1],
  ] as const) {
    const sent = network();
    const result = watch(request('/v1/areas'));
    await pass(seconds);
    sent[by]!.headers(status);
    await settle();
    // At once, not only when the body has arrived.
    if (seconds === 9) expect(sent[1 - by]!.signal.aborted).toBe(true);
    sent[by]!.body({});
    await settle();
    expect(result.error).toMatchObject({ code });
    nothingLeft();
    await pass(60);
    expect(sent).toHaveLength(seconds === 1 ? 1 : 2);
  }
});

type Fail = (attempt: Sent) => Promise<void> | void;
const failures: [string, Fail][] = [
  ['429', (attempt) => attempt.headers(429)],
  ['500', (attempt) => attempt.headers(500)],
  ['503', (attempt) => attempt.headers(503)],
  ['a lost connection', (attempt) => attempt.fail()],
  [
    'a broken body',
    async (attempt) => {
      attempt.headers();
      await settle();
      attempt.fail();
    },
  ],
];
describe.each(failures)('%s', (name, fail) => {
  test('ends the request at once when there is no repeat yet', async () => {
    const sent = network();
    const result = watch(request('/v1/areas'));
    await pass(1);
    await fail(sent[0]!);
    await settle();
    expect(result.error).toMatchObject(unreachable);
    nothingLeft();
    await pass(60);
    expect(sent).toHaveLength(1);
  });

  // The first request's body can break off only after it has cancelled the repeat.
  test.each(name === 'a broken body' ? [1] : [0, 1])(
    'of attempt %i waits for the other one',
    async (failed) => {
      const start = async () => {
        const sent = network();
        const controller = new AbortController();
        const result = watch(request('/v1/areas', controller.signal));
        await pass(9);
        await fail(sent[failed]!);
        await settle();
        expect(result).toEqual({});
        const other = sent[1 - failed]!;
        expect(other.signal.aborted).toBe(false);
        return { sent, result, other, controller };
      };
      const success = await start();
      await pass(15);
      success.other.headers();
      success.other.body('other');
      await settle();
      expect(success.result.value).toBe('other');
      nothingLeft();

      const refused = await start();
      refused.other.headers(404);
      refused.other.body({});
      await settle();
      expect(refused.result.error).toMatchObject({ code: 'NOT_FOUND' });
      nothingLeft();

      for (const [, failToo] of failures) {
        const both = await start();
        await failToo(both.other);
        await settle();
        expect(both.result.error).toMatchObject(unreachable);
        nothingLeft();
      }

      const lost = await start();
      await pass(20);
      expect(lost.result).toEqual({});
      await pass(1);
      expect(lost.result.error).toMatchObject(unreachable);
      expect(lost.other.signal.aborted).toBe(true);
      expect(lost.sent).toHaveLength(2);
      nothingLeft();

      const cancelled = await start();
      cancelled.controller.abort();
      expect(cancelled.other.signal.aborted).toBe(true);
      nothingLeft();
      await settle();
      expect(cancelled.result.error).toMatchObject({
        message: 'native cancelled',
      });
      expect(cancelled.result.error).not.toHaveProperty('code');
    },
  );
});

test('a body of the first request that breaks off after the repeat was sent is an error at once', async () => {
  const sent = network();
  const result = watch(request('/v1/areas'));
  await pass(9);
  sent[0]!.headers();
  await settle();
  sent[0]!.fail();
  await settle();
  expect(result.error).toMatchObject(unreachable);
  expect(sent[1]!.signal.aborted).toBe(true);
  nothingLeft();
});

describe('cancelling', () => {
  test.each([
    ['the first request', 1, 1, false],
    ['both requests', 9, 2, false],
    ['the body', 9, 2, true],
  ])('%s', async (_, seconds, count, body) => {
    const sent = network();
    const controller = new AbortController();
    const removed = jest.spyOn(controller.signal, 'removeEventListener');
    const result = watch(getAreas(controller.signal));
    await pass(seconds);
    if (body) sent[1]!.headers();
    await settle();
    controller.abort();
    // Before anything else runs.
    expect(sent.map(({ signal }) => signal.aborted)).toEqual(
      Array.from({ length: count }, () => true),
    );
    nothingLeft();
    await settle();
    expect(result.error).toMatchObject({ message: 'native cancelled' });
    expect(result.error).not.toHaveProperty('code');
    expect(removed).toHaveBeenCalledWith('abort', expect.any(Function));
    await pass(60);
    expect(sent).toHaveLength(count);
  });

  test('before it starts', async () => {
    const sent = network();
    const controller = new AbortController();
    controller.abort();
    const result = watch(request('/v1/areas', controller.signal));
    expect(sent.every(({ signal }) => signal.aborted)).toBe(true);
    nothingLeft();
    await settle();
    expect(result.error).toMatchObject({ message: 'native cancelled' });
  });
});

test('the saved refresh keeps its own limit: one request, no other timer, its own signal', async () => {
  const sent = network();
  const { signal } = new AbortController();
  watch(getEventDetailsBatch(['demo:1'], signal));
  watch(getEventDetails('demo:1', signal, true));
  nothingLeft();
  await pass(60);
  expect(sent).toHaveLength(2);
  for (const attempt of sent) expect(attempt.signal).toBe(signal);
});

/**
 * Timers as React Native 0.86 runs them (`JavaTimerManager.kt`, `RCTTiming.mm`):
 * none fires in the background, an overdue one fires once on return, and an
 * interval is then due again a full period later.
 */
function phoneTimers() {
  let now = 0;
  let last = 0;
  const timers = new Map<
    number,
    { due: number; period?: number; run: () => void }
  >();
  const add = (run: () => void, delay = 0, repeat = false) => {
    const id = ++last;
    timers.set(id, {
      due: now + delay,
      period: repeat ? delay : undefined,
      run,
    });
    return id;
  };
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation(((run: () => void, delay: number) =>
      add(run, delay)) as never);
  jest
    .spyOn(globalThis, 'setInterval')
    .mockImplementation(((run: () => void, delay: number) =>
      add(run, delay, true)) as never);
  for (const name of ['clearTimeout', 'clearInterval'] as const)
    jest.spyOn(globalThis, name).mockImplementation(((id: number) => {
      timers.delete(id);
    }) as never);
  const frame = () => {
    for (const [id, timer] of [...timers]) {
      if (timer.due > now || !timers.has(id)) continue;
      if (timer.period) timer.due = now + timer.period;
      else timers.delete(id);
      timer.run();
    }
  };
  return {
    count: () => timers.size,
    async foreground(seconds: number) {
      for (let i = 0; i < seconds * 10; i++) {
        now += 100;
        frame();
        await settle();
      }
    },
    async background(seconds: number) {
      now += seconds * 1000;
      frame();
      await settle();
    },
  };
}
describe('after time in the background', () => {
  let phone: ReturnType<typeof phoneTimers>;
  beforeEach(() => {
    phone = phoneTimers();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  test.each([
    ['before the repeat', 3, 600],
    ['after the repeat', 12, 600],
    // The limit would have been due just after the return.
    ['for less than the limit', 2, 27],
  ])('%s, a request gets the rest of its time', async (_, before, away) => {
    const sent = network();
    const result = watch(request('/v1/areas'));
    await phone.foreground(before);
    await phone.background(away);
    expect(result.error).toBeUndefined();
    expect(sent).toHaveLength(before < 8 ? 1 : 2);
    // The time away counts as one second at most.
    await phone.foreground(30 - before - 2);
    expect(result.error).toBeUndefined();
    expect(sent).toHaveLength(2);
    await phone.foreground(2);
    expect(result.error).toMatchObject(unreachable);
    expect(phone.count()).toBe(0);
  });
  test('an answer that waited for the return is used', async () => {
    const sent = network();
    const result = watch(request('/v1/areas'));
    await phone.foreground(3);
    await phone.background(600);
    sent[0]!.headers();
    sent[0]!.body('waited');
    await settle();
    expect(result.value).toBe('waited');
    expect(sent).toHaveLength(1);
    expect(phone.count()).toBe(0);
  });
});
