import { locale } from '../text';

/**
 * Keeps what `build` makes for each key, such as an Intl formatter for each time
 * zone: on a phone, making one takes about 500 times as long as using it. Only
 * for keys with few values; the contract allows one time zone and one currency.
 */
export function reuse<T>(build: (key: string) => T): (key: string) => T {
  const made = new Map<string, T>();
  return (key) => {
    let value = made.get(key);
    if (value === undefined) made.set(key, (value = build(key)));
    return value;
  };
}

/** One formatter for each time zone. Call this once, outside any function. */
export const zonedFormat = (
  options: Intl.DateTimeFormatOptions,
  // Set for formats that are read back as numbers.
  fixedLocale = locale,
) =>
  reuse(
    (timeZone) =>
      new Intl.DateTimeFormat(fixedLocale, { ...options, timeZone }),
  );
