import type { EventSummary } from '@mireqo/contracts';
import { reuse, zonedFormat } from './formatters';
import { language, locale, t } from '../text';
const dayFormat = zonedFormat({
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const timeFormat = zonedFormat({ hour: 'numeric', minute: '2-digit' });
// An iPhone writes "6:30 pm" where Mexico writes "6:30 p.m.".
const withPeriods = (time: string) =>
  language === 'es' ? time.replace(/([ap])m$/i, '$1.m.') : time;
export const formatTime = (instant: Date, timeZone: string) =>
  withPeriods(timeFormat(timeZone).format(instant));
const moneyFormat = (maximumFractionDigits: number) =>
  reuse(
    (currency) =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        // In Spanish `$` means pesos; for a visitor it could be dollars.
        currencyDisplay: language === 'es' ? 'symbol' : 'code',
        maximumFractionDigits,
      }),
  );
const wholeMoney = moneyFormat(0);
const exactMoney = moneyFormat(2);
export function formatSchedule(schedule: EventSummary['schedule']): string {
  if (schedule.kind === 'unannounced') return t.event.dateUnknown;
  if (schedule.kind === 'date-only')
    return `${formatReferenceDate(schedule.date)} · ${t.event.timeUnknown}`;
  const date = new Date(schedule.startsAt);
  const day = dayFormat(schedule.timezone).format(date);
  const time = formatTime(date, schedule.timezone);
  return `${day} · ${t.event.cityTime(time)}`;
}
export function formatPrice(price: EventSummary['price']): string | null {
  if (price.kind === 'unknown') return null;
  if (price.kind === 'free') return t.prices.free;
  const money = (amount: number) =>
    (amount % 100 ? exactMoney : wholeMoney)(price.currency).format(
      amount / 100,
    );
  if (price.kind === 'range')
    return `${money(price.minMinor)}–${money(price.maxMinor)}`;
  const amount = money(price.amountMinor);
  return price.kind === 'starting-at' ? t.event.from(amount) : amount;
}
/** A moment such as the last refresh; by default in the phone's own time zone. */
export function formatMoment(instant: string, timeZone?: string) {
  // Not reused: the phone's time zone can change.
  return withPeriods(
    new Intl.DateTimeFormat(locale, {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(instant)),
  );
}
export function formatReferenceDate(date: string) {
  // UTC is only a formatting carrier for a calendar date; no event time is inferred.
  return dayFormat('UTC').format(new Date(`${date}T12:00:00Z`));
}
