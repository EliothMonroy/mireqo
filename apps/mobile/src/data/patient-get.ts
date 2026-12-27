// A repeat after this many seconds without an answer; most answers take less than one.
const repeatAfter = 8;
// Long enough for a cold launch on a link with a 5-second round trip.
const giveUpAfter = 30;

/**
 * A GET whose answer may get lost on the way. When no response headers have
 * arrived after 8 seconds, the same GET is sent once more. The first complete
 * answer or refusal (4xx) wins. An attempt that fails (429, 5xx, a lost
 * connection, a broken body) ends the request only when no other is running, so
 * the repeat cannot spoil an answer still on its way. After 30 seconds, with the
 * body included, the request fails.
 */
export function patientGet<T>(
  url: string,
  read: (response: Response) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    // Attempts whose answer or body is still wanted.
    const open = new Set<AbortController>();
    let answered = false;
    let seconds = 0;
    // Counts ticks instead of reading a clock. In the background the system
    // pauses timers and an overdue interval fires once on return, so the time
    // away counts as one second at most and the request keeps the rest.
    const clock = setInterval(() => {
      seconds++;
      if (seconds === repeatAfter && !answered) void send(true);
      if (seconds < giveUpAfter) return;
      end();
      cancelAllBut();
      reject(new Error('No complete answer in time'));
    }, 1000);
    const end = () => {
      clearInterval(clock);
      signal?.removeEventListener('abort', cancel);
    };
    const cancelAllBut = (kept?: AbortController) => {
      for (const attempt of [...open]) {
        if (attempt === kept) continue;
        open.delete(attempt);
        attempt.abort();
      }
    };
    // The attempts stay open, so fetch's own cancellation error is passed on.
    const cancel = () => {
      end();
      for (const attempt of [...open]) attempt.abort();
    };
    const send = async (isRepeat = false) => {
      const attempt = new AbortController();
      open.add(attempt);
      try {
        const response = await fetch(url, { signal: attempt.signal });
        if (!open.has(attempt)) return;
        answered = true;
        const { ok, status } = response;
        const failed = status === 429 || status >= 500;
        // Once the first request is being answered, the repeat would only take
        // its share of a slow link. The repeat has to complete before it wins.
        if (!failed && (!ok || !isRepeat)) cancelAllBut(attempt);
        const value = await read(response);
        if (!open.has(attempt)) return;
        cancelAllBut(attempt);
        end();
        resolve(value);
      } catch (error) {
        if (!open.delete(attempt)) return;
        // The other attempt may still succeed.
        if (open.size && !signal?.aborted) return;
        end();
        reject(error);
      }
    };
    signal?.addEventListener('abort', cancel);
    void send();
    if (signal?.aborted) cancel();
  });
}
