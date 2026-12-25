import type {
  DiscoveryDate,
  SearchCriteria,
  SearchTime,
} from '@mireqo/contracts';
export function localDate(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
export function dateRange(
  date: string,
  mode: DiscoveryDate,
): { start: string; end: string } | null {
  if (mode === 'default') return null;
  if (mode === 'today') return { start: date, end: date };
  if (mode === 'tomorrow') {
    const day = addDays(date, 1);
    return { start: day, end: day };
  }
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const untilSunday = (7 - weekday) % 7;
  if (mode === 'week') return { start: date, end: addDays(date, untilSunday) };
  return {
    start: addDays(date, weekday === 0 ? 0 : 6 - weekday),
    end: addDays(date, untilSunday),
  };
}
// Unlike discovery, search adds the following week and a caller-chosen range.
export function searchDateRange(
  today: string,
  { date, from, to }: Pick<SearchCriteria, 'date' | 'from' | 'to'>,
): { start: string; end: string } | null {
  if (date === 'any') return null;
  if (date === 'custom') return { start: from!, end: to! };
  if (date !== 'next-week') return dateRange(today, date);
  const monday = addDays(dateRange(today, 'week')!.end, 1);
  return { start: monday, end: addDays(monday, 6) };
}
// First hour and number of local start hours in each window; night wraps midnight.
const windows = {
  morning: [5, 7],
  afternoon: [12, 6],
  evening: [18, 4],
  night: [22, 7],
} as const;
export function hoursOfDay(time: Exclude<SearchTime, 'any'>): number[] {
  const [first, length] = windows[time];
  return Array.from({ length }, (_, index) => (first + index) % 24);
}
