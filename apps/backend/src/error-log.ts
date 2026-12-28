// What a log may say about an error: its type, its code and where it was thrown.
// The message is left out, because it can hold stored data, SQL or credentials.
export function describeError(error: unknown) {
  if (!(error instanceof Error)) return { name: typeof error };
  const { code } = error as { code?: unknown };
  return {
    name: error.name,
    ...(typeof code === 'string' && /^\w+$/.test(code) ? { code } : {}),
    at: (error.stack ?? '')
      .split('\n')
      .filter((line) => /^ {4}at .+:\d+:\d+\)?$/.test(line))
      .slice(0, 5)
      .map((line) => line.trim()),
  };
}
