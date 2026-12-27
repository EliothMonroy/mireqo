import { request } from './catalog';
import { tick } from '../test/reminders-fixtures';

// Many random orders of answers, failures and cancelling, checked against rules
// that hold for every order. The seed is in the test name, so a failure repeats.
function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return (state >>> 8) % below;
  };
}
type Plan = {
  /** Milliseconds from sending to the headers; Infinity is a lost answer. */
  headers: number;
  status: number;
  /** Milliseconds from the headers to the end of the body, or to its failure. */
  body: number;
  bodyFails: boolean;
  connectionFails: boolean;
};
type Attempt = Plan & { sentAt: number; endedAt?: number };

const originalFetch = globalThis.fetch;
const unhandled: unknown[] = [];
const onUnhandled = (error: unknown) => unhandled.push(error);
beforeAll(() => process.on('unhandledRejection', onUnhandled));
afterAll(() => {
  process.off('unhandledRejection', onUnhandled);
});
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate'] });
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.useRealTimers();
});

async function run(seed: number) {
  const pick = random(seed);
  const times = [0, 1, 500, 7999, 8000, 8001, 9000, 15000, 21999, 29999, 30000];
  const plan = (): Plan => ({
    headers: pick(4) === 0 ? Infinity : times[pick(times.length)]!,
    status: [200, 200, 200, 200, 404, 503][pick(6)]!,
    body: pick(6) === 0 ? Infinity : [0, 1, 700, 8000, 20000][pick(5)]!,
    bodyFails: pick(6) === 0,
    connectionFails: pick(5) === 0,
  });
  const attempts: Attempt[] = [];
  const start = Date.now();
  const elapsed = () => Date.now() - start;
  globalThis.fetch = jest.fn(
    (_url: string, { signal }: { signal: AbortSignal }) => {
      const attempt: Attempt = { ...plan(), sentAt: elapsed() };
      attempts.push(attempt);
      const timers: ReturnType<typeof setTimeout>[] = [];
      const later = (run: () => void, delay: number) => {
        if (delay !== Infinity) timers.push(setTimeout(run, delay));
      };
      return new Promise((resolve, reject) => {
        let failBody = (_: Error) => {};
        const stop = () => {
          // As the native module does: no event after a cancellation.
          timers.forEach(clearTimeout);
          attempt.endedAt ??= elapsed();
          reject(new Error('native cancelled'));
          failBody(new Error('native cancelled'));
        };
        if (signal.aborted) return stop();
        signal.addEventListener('abort', stop);
        later(() => {
          if (attempt.connectionFails) {
            attempt.endedAt = elapsed();
            return reject(new Error('connection lost'));
          }
          const body = new Promise((done, fail) => {
            failBody = fail;
            // The app does not read the body of this status.
            if (attempt.status === 503) {
              attempt.endedAt = elapsed();
              return;
            }
            later(() => {
              attempt.endedAt = elapsed();
              if (attempt.bodyFails) fail(new Error('connection lost'));
              else done(attempts.indexOf(attempt));
            }, attempt.body);
          });
          body.catch(() => {});
          resolve({
            ok: attempt.status === 200,
            status: attempt.status,
            json: () => body,
          });
        }, attempt.headers);
      });
    },
  ) as unknown as typeof fetch;

  const controller = new AbortController();
  const listeners = { added: 0, removed: 0 };
  const { signal } = controller;
  const add = signal.addEventListener.bind(signal);
  const remove = signal.removeEventListener.bind(signal);
  signal.addEventListener = ((...args: Parameters<typeof add>) => {
    listeners.added++;
    add(...args);
  }) as typeof signal.addEventListener;
  signal.removeEventListener = ((...args: Parameters<typeof remove>) => {
    listeners.removed++;
    remove(...args);
  }) as typeof signal.removeEventListener;
  const cancelAt =
    pick(3) === 0
      ? [0, 1, 7999, 8000, 8001, 12000, 29999, 30000][pick(8)]!
      : Infinity;
  let settled = 0;
  let timersAfterEnd: number | undefined;
  let at = -1;
  let value: unknown;
  let error: { code?: string; message?: string } | undefined;
  request('/v1/areas', signal).then(
    (result) => {
      settled++;
      at = elapsed();
      value = result;
    },
    (failure) => {
      settled++;
      at = elapsed();
      error = failure;
    },
  );
  const stops = [
    ...new Set(
      [0, 1, 500, 501, 700, 701, 7999, 8000, 8001, 8002, 8500, 8501, 8700]
        .concat([9000, 9001, 9700, 12000, 15000, 15001, 15700, 16000, 16001])
        .concat([17000, 20000, 20001, 20500, 21999, 22000, 23000, 24000])
        .concat([25000, 28000, 28001, 29000, 29998, 29999, 30000, 30001]),
    ),
  ];
  for (const stop of stops) {
    if (stop > elapsed()) await jest.advanceTimersByTimeAsync(stop - elapsed());
    if (stop === cancelAt) {
      const wasOpen = settled === 0;
      controller.abort();
      if (wasOpen) expect(jest.getTimerCount()).toBe(0);
    }
    await tick();
    timersAfterEnd ??= settled ? jest.getTimerCount() : undefined;
  }
  return {
    timersAfterEnd,
    attempts,
    settled,
    at,
    value,
    error,
    cancelAt,
    listeners,
  };
}

test.each(Array.from({ length: 20 }, (_, i) => i * 50))(
  'random orders %i to +49 end once, in time and with nothing left',
  async (from) => {
    for (let seed = from + 1; seed <= from + 50; seed++) {
      const result = await run(seed);
      const { attempts, settled, at, value, error, cancelAt } = result;
      const context = JSON.stringify({ seed, ...result });
      const check = (rule: string, ok: boolean) => {
        if (!ok) throw new Error(`${rule}: ${context}`);
      };
      const cancelled = at >= cancelAt;
      check('it ends exactly once', settled === 1);
      check('it ends within 30 seconds', at <= 30000);
      check('at most two requests', attempts.length <= 2);
      check('no timer is left', result.timersAfterEnd === 0);
      check(
        'no listener is left',
        result.listeners.added === 1 && result.listeners.removed > 0,
      );
      check(
        'nothing goes on after the end',
        attempts.every(({ endedAt }) => endedAt !== undefined),
      );
      check(
        'the repeat is sent at 8 seconds',
        attempts.length < 2 || attempts[1]!.sentAt === 8000,
      );
      if (error) {
        check(
          'an error has the usual text, a cancellation has no code',
          cancelled || error.code !== undefined,
        );
      } else {
        const winner = attempts[value as number]!;
        check(
          'the value is that of a complete answer',
          winner.status === 200 && !winner.bodyFails,
        );
      }
      const first = attempts[0]!;
      // Without the repeat, the outcome is that of the first request alone.
      // A body of 0 ms takes one more in fake time.
      const alone = first.headers + first.body + 1;
      if (
        cancelAt === Infinity &&
        first.status === 200 &&
        !first.connectionFails &&
        !first.bodyFails &&
        alone < 30000
      ) {
        const refused = attempts[1]?.status === 404 && error;
        check(
          'the repeat costs no answer and no time',
          !!refused || (value !== undefined && at <= alone),
        );
      }
      if (cancelAt === Infinity && first.headers < 8000)
        check('no repeat after headers', attempts.length === 1);
    }
    expect(unhandled).toEqual([]);
  },
);
