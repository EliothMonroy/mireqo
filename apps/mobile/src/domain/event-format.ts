import type { EventSummary } from '@mireqo/contracts';
import { reuse } from './formatters';
const dayFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone,
    }),
);
const timeFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }),
);
const moneyFormat = (maximumFractionDigits: number) =>
  reuse(
    (currency) =>
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        maximumFractionDigits,
      }),
  );
const wholeMoney = moneyFormat(0);
const exactMoney = moneyFormat(2);
export function formatSchedule(schedule: EventSummary['schedule']): string {
  if (schedule.kind === 'unannounced') return 'Date to be announced';
  if (schedule.kind === 'date-only') {
    // UTC is only a formatting carrier for a calendar date; no event time is inferred.
    const date = new Date(`${schedule.date}T12:00:00Z`);
    return `${dayFormat('UTC').format(date)} · Time to be announced`;
  }
  const date = new Date(schedule.startsAt);
  const day = dayFormat(schedule.timezone).format(date);
  const time = timeFormat(schedule.timezone).format(date);
  return `${day} · ${time} (Mexico City time)`;
}
export function formatPrice(price: EventSummary['price']): string | null {
  if (price.kind === 'unknown') return null;
  if (price.kind === 'free') return 'Free';
  const money = (amount: number) =>
    (amount % 100 ? exactMoney : wholeMoney)(price.currency).format(
      amount / 100,
    );
  if (price.kind === 'range')
    return `${money(price.minMinor)}–${money(price.maxMinor)}`;
  return `${price.kind === 'starting-at' ? 'From ' : ''}${money(price.amountMinor)}`;
}
/** A moment such as the last refresh, in the phone's own time zone. */
export function formatMoment(instant: string) {
  // Not reused: the phone's time zone can change.
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(instant));
}
export function formatReferenceDate(date: string) {
  return dayFormat('UTC').format(new Date(`${date}T12:00:00Z`));
}
