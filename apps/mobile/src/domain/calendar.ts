// Calendar math on `YYYY-MM-DD` local dates and `YYYY-MM` months. UTC is only a
// carrier for the arithmetic: "today" always comes from the caller, never from
// the device clock or time zone.
const DAY = 86_400_000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

export const MAX_RANGE_DAYS = 366;
export interface DateRange {
  from: string;
  to: string;
}
export function addDays(date: string, days: number): string {
  return toDate(toTime(date) + days * DAY);
}
export function monthOf(date: string): string {
  return date.slice(0, 7);
}
export function addMonths(month: string, count: number): string {
  const [year, index] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, index - 1 + count, 1))
    .toISOString()
    .slice(0, 7);
}
// Weeks start on Monday, like the search API's weeks. Blank cells pad the ends.
export function monthWeeks(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const lead = (new Date(toTime(first)).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let day = first; monthOf(day) === month; day = addDays(day, 1))
    cells.push(day);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) =>
    cells.slice(week * 7, week * 7 + 7),
  );
}
// The part of a range that can still be chosen; null once every day has passed.
export function remainingRange(
  range: DateRange | null,
  today: string,
): DateRange | null {
  if (!range || range.to < today) return null;
  return range.from < today ? { from: today, to: range.to } : range;
}
// The first tap chooses one day. A later day after it completes a range; any
// other tap starts over with that day.
export function pickDay(range: DateRange | null, day: string): DateRange {
  if (
    range &&
    range.from === range.to &&
    day > range.from &&
    day <= addDays(range.from, MAX_RANGE_DAYS - 1)
  )
    return { from: range.from, to: day };
  return { from: day, to: day };
}
