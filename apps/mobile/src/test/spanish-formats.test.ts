import { formatDistance } from '../domain/area-finder';
import {
  formatMoment,
  formatPrice,
  formatSchedule,
} from '../domain/event-format';
import { areaContext, areaName, eventCategory } from '../domain/names';
import { planReminders, reminderAt } from '../domain/reminders';
import { rangeLabel, searchSuggestions } from '../domain/search-filters';
import { savedEvent } from './discovery-fixtures';
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es', languageTag: 'es-ES' }],
}));

const timezone = 'America/Mexico_City' as const;
const evening = {
  kind: 'exact' as const,
  startsAt: '2026-12-30T00:30:00Z',
  timezone,
};
// The spaces inside "p. m." and around amounts differ between systems.
const plain = (text: string | null) => text?.replace(/\s/g, ' ');

test('dates and times are written as in Mexico, whichever Spanish the phone has', () => {
  expect(plain(formatSchedule(evening))).toBe(
    '29 dic 2026 · 6:30 p.m. (hora de la Ciudad de México)',
  );
  expect(
    formatSchedule({ kind: 'date-only', date: '2026-12-29', timezone }),
  ).toBe('29 dic 2026 · Hora por confirmar');
  expect(formatSchedule({ kind: 'unannounced' })).toBe('Fecha por confirmar');
  expect(plain(formatMoment(evening.startsAt, timezone))).toBe(
    '29 dic 2026, 6:30 p.m.',
  );
  expect(
    rangeLabel({ from: '2026-12-29', to: '2027-01-02' }, '2026-12-01'),
  ).toBe('29 dic – 2 ene 2027');
});
test('an iPhone, which writes "pm", gets the periods too', () => {
  jest
    .spyOn(Intl, 'DateTimeFormat')
    .mockReturnValueOnce({ format: () => '29 dic 2026, 6:30 pm' } as never);
  expect(formatMoment(evening.startsAt)).toBe('29 dic 2026, 6:30 p.m.');
  jest.restoreAllMocks();
});
test('prices are in pesos with their sign', () => {
  const price = { amountMinor: 150000, currency: 'MXN' as const };
  expect(formatPrice({ kind: 'fixed', ...price })).toBe('$1,500');
  expect(formatPrice({ kind: 'starting-at', ...price })).toBe('Desde $1,500');
  expect(
    formatPrice({ kind: 'fixed', amountMinor: 1550, currency: 'MXN' }),
  ).toBe('$15.50');
  expect(
    formatPrice({
      kind: 'range',
      minMinor: 5000,
      maxMinor: 10000,
      currency: 'MXN',
    }),
  ).toBe('$50–$100');
  expect(formatPrice({ kind: 'free' })).toBe('Gratis');
});
test('distances', () => {
  expect(formatDistance(0.4)).toBe('a menos de 1 km');
  expect(formatDistance(2283)).toBe('a unos 2,280 km');
});
test('the English names of the server are translated, and unknown ones kept', () => {
  const city = {
    id: 'mexico-city',
    name: 'Mexico City',
    administrativeContext: 'Entire city · All boroughs',
  };
  expect(areaName(city)).toBe('Ciudad de México');
  expect(areaContext(city)).toBe('Toda la ciudad · Todas las alcaldías');
  expect(areaName({ id: 'coacalco', name: 'Coacalco' })).toBe('Coacalco');
  const other = { id: 'toluca', name: 'Toluca', administrativeContext: 'New' };
  expect([areaName(other), areaContext(other)]).toEqual(['Toluca', 'New']);
  expect(eventCategory('Outdoors')).toBe('Al aire libre');
  expect(eventCategory('Teatro')).toBe('Teatro');
});
test('categories are suggested by their Spanish names, with or without accents', () => {
  expect(searchSuggestions([], 'musi').categories).toMatchObject([
    { id: 'music', label: 'Música' },
  ]);
  expect(searchSuggestions([], 'market').categories).toEqual([]);
});
test('a reminder in the old language is replaced, at the same time', () => {
  const saved = savedEvent({ title: 'Concierto', schedule: evening });
  const at = new Date(reminderAt(evening, 'on-day')!).toISOString();
  // 9 in the morning in Mexico City: read from numbers, not from words.
  expect(at).toBe('2026-12-29T15:00:00.000Z');
  const id = 'mireqo.reminder:one';
  const now = Date.parse('2026-12-20T00:00:00Z');
  const plan = planReminders([saved], 'on-day', now, [
    { id, title: 'Concierto', body: 'Tuesday, Dec 29', at },
  ]);
  expect(plan.cancel).toEqual([]);
  expect(
    plan.schedule.map((item) => ({ ...item, body: plain(item.body) })),
  ).toEqual([
    {
      id,
      title: 'Concierto',
      body: 'Evento de demostración · martes 29 de dic · 6:30 p.m. (hora de la Ciudad de México)',
      at,
    },
  ]);
  expect(planReminders([saved], 'on-day', now, plan.schedule).schedule).toEqual(
    [],
  );
});
