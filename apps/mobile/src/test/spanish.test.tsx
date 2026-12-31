import { act, render, waitFor } from '@testing-library/react-native';
import {
  Dimensions,
  Platform,
  StyleSheet,
  type AccessibilityState,
} from 'react-native';
import { reloadAppAsync } from 'expo';
import { useLocales } from 'expo-localization';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import SavedRoute from '../app/(tabs)/saved';
import SettingsRoute from '../app/(tabs)/settings';
import EventsRoute from '../app/(tabs)/(discover)/events';
import RootLayout from '../app/_layout';
import AboutRoute from '../app/about';
import EventRoute from '../app/event';
import InterestsRoute from '../app/interests';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { createAreaPreference } from '../data/area-preference';
import { openCalendarWindow } from '../data/device-calendar';
import { locateDevice } from '../data/device-location';
import { shareText } from '../data/event-actions';
import {
  answerCatalog,
  appears,
  buttonAppears,
  press,
  renderApp,
} from './app-harness';
import { areas, detailsOf, exactAt, savedEvent } from './discovery-fixtures';
import { memory, savedStore } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');
jest.mock('../data/device-location');
jest.mock('../data/device-calendar', () => ({
  hasCalendarWindow: () => true,
  openCalendarWindow: jest.fn(async () => {}),
}));
// The root layout is only asked whether it starts the app again.
jest.mock('../bootstrap/AppProviders', () => ({ AppProviders: () => null }));
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  reloadAppAsync: jest.fn(async () => {}),
}));
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es' }],
  useLocales: jest.fn(() => [{ languageCode: 'es' }]),
}));

// Everything a person can read or hear, without the names of events and areas.
function said(): string[] {
  const found: string[] = [];
  const visit = (node: unknown): void => {
    if (typeof node === 'string') found.push(node);
    if (Array.isArray(node)) node.forEach(visit);
    if (!node || typeof node !== 'object' || !('props' in node)) return;
    const { props, children } = node as {
      props: Record<string, unknown>;
      children: unknown;
    };
    for (const name of [
      'accessibilityLabel',
      'accessibilityHint',
      'placeholder',
    ])
      if (typeof props[name] === 'string') found.push(props[name]);
    const { accessibilityRole: role, accessibilityState: state } = props;
    const { checked, expanded, busy } = (state ?? {}) as AccessibilityState;
    if (
      role === 'radio' ||
      role === 'checkbox' ||
      expanded ||
      busy ||
      (checked !== undefined && role !== 'switch')
    )
      found.push('This is said by React Native, in English on an iPhone');
    visit(children);
  };
  visit(screen.toJSON());
  return found.map((text) =>
    text.replace(/Event in coacalco|\w+ pick|INEGI.*/g, ''),
  );
}
const english =
  /\b(the|this|your|you|and|or|not|no|to|of|for|from|with|in|on|is|are|event|events|date|time|price|area|show|open|save|saved|see|all|any|free|loading|refresh|choose|search)\b/i;
// "No" is Spanish too.
// A time ends with "p.m.", so a period after it would be a second one.
const leftovers = () =>
  said().filter(
    (text) =>
      english.test(text.replace(/\bno\b/gi, '')) || text.includes('m..'),
  );

const start = Date.now() + 5 * 86_400_000;
const concert = savedEvent({
  id: 'demo:one',
  title: 'Concierto',
  category: 'Music',
  schedule: exactAt(start),
  price: { kind: 'starting-at', amountMinor: 9000, currency: 'MXN' },
  status: 'postponed',
});

test('no English is left on the main screens', async () => {
  answerCatalog();
  const details = detailsOf(concert, {
    endsAt: new Date(start + 7_200_000).toISOString(),
    description: 'Una descripción.',
    address: 'Calle 1',
    externalUrl: 'https://example.org/',
  });
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => details,
  })) as jest.Mock;
  const saved = savedStore([concert]);
  await saved.hydrate();
  await renderApp({
    routes: {
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': SavedRoute,
      '(tabs)/settings': SettingsRoute,
      about: AboutRoute,
      interests: InterestsRoute,
      event: EventRoute,
    },
    stores: { saved },
  });
  await buttonAppears('Cambiar de zona, ahora coacalco');
  await appears('Eventos gratis');
  expect(leftovers()).toEqual([]);

  await press('Cambiar de zona, ahora coacalco');
  await buttonAppears('Usar mi ubicación');
  // The context comes from the table of the app, not from the server.
  await buttonAppears('Elegir tultitlan, Municipio · Estado de México');
  expect(leftovers()).toEqual([]);
  await press('Cerrar la selección de zona');

  await act(async () => router.navigate('/search'));
  await buttonAppears('Filtros');
  await press('Filtros');
  await appears('Hora del día');
  await press('Fecha: Elegir fecha');
  await buttonAppears('Mes siguiente');
  expect(leftovers()).toEqual([]);
  await press('Cerrar filtros sin aplicar');
  await press('Mostrar eventos: Música');
  await appears('3 eventos');
  expect(leftovers()).toEqual([]);

  await act(async () => router.navigate('/saved'));
  await buttonAppears('Quitar Concierto de Guardados');
  await appears('Música');
  await appears('Desde $90');
  await appears('Pospuesto');
  expect(leftovers()).toEqual([]);

  await press('Abrir Concierto');
  await appears('Sobre este evento');
  expect(leftovers()).toEqual([]);

  await act(async () => router.navigate('/settings'));
  await buttonAppears('Zona, coacalco');
  expect(leftovers()).toEqual([]);

  await act(async () => router.navigate('/interests'));
  await appears('¿Qué te gusta?');
  expect(leftovers()).toEqual([]);

  await act(async () => router.navigate('/about'));
  await appears('Privacidad');
  expect(leftovers()).toEqual([]);
});
test('Mexico City has its Spanish name on every screen, also in a saved event', async () => {
  // As the server sends it, and as it was saved before Mireqo had Spanish.
  const city = {
    ...areas[0]!,
    id: 'mexico-city',
    name: 'Mexico City',
    administrativeContext: 'Entire city · All boroughs',
  };
  areas.push(city);
  answerCatalog();
  const old = savedEvent({
    id: 'demo:old',
    title: 'Concierto',
    areaId: city.id,
    venue: 'Foro',
    schedule: exactAt(start),
  });
  const snapshot = { ...old, area: city };
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => detailsOf(snapshot, { address: 'Calle 1' }),
  })) as jest.Mock;
  // Cuernavaca, south of the city.
  jest.mocked(locateDevice).mockResolvedValue({
    status: 'found',
    place: { latitude: 18.92, longitude: -99.23, accuracy: 20 },
  });
  const saved = savedStore([snapshot]);
  const preference = createAreaPreference(memory({ 'selected-area': city.id }));
  await Promise.all([saved.hydrate(), preference.hydrate()]);
  await renderApp({
    routes: {
      '(tabs)/(discover)/events': EventsRoute,
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': SavedRoute,
      '(tabs)/settings': SettingsRoute,
      event: EventRoute,
    },
    stores: { saved, preference },
  });
  const inSpanish = () =>
    expect(said().join('\n')).not.toMatch(/Mexico City|Entire city/);
  await buttonAppears('Cambiar de zona, ahora Ciudad de México');
  await appears('Ciudad de México ⌄');
  inSpanish();

  await press('Cambiar de zona, ahora Ciudad de México');
  await buttonAppears(
    'Elegir Ciudad de México, Toda la ciudad · Todas las alcaldías',
  );
  await appears('Toda la ciudad · Todas las alcaldías');
  await press('Usar mi ubicación');
  await appears(/La más cercana es Ciudad de México, a unos \d+ km\.$/);
  await buttonAppears('Explorar Ciudad de México');
  inSpanish();
  await press('Cerrar la selección de zona');

  await press('Explorar Música');
  await buttonAppears('Volver a Descubrir');
  await appears(/^Ciudad de México · /);
  inSpanish();

  await act(async () => router.navigate('/search'));
  await buttonAppears('Filtros');
  await buttonAppears('Cambiar de zona, ahora Ciudad de México');
  inSpanish();

  await act(async () => router.navigate('/settings'));
  await buttonAppears('Zona, Ciudad de México');
  inSpanish();

  await act(async () => router.navigate('/saved'));
  await appears(/^Ciudad de México · Solo resumen/);
  inSpanish();

  await press('Abrir Concierto');
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
  await appears('Foro Calle 1 Ciudad de México');
  await appears(/^Evento de demostración · Ciudad de México\./);
  inSpanish();

  await press('Agregar al calendario');
  expect(jest.mocked(openCalendarWindow).mock.calls[0]![0]).toMatchObject({
    title: 'Demo · Concierto',
    location: 'Foro, Calle 1, Ciudad de México',
  });
  expect(shareText(snapshot)).toContain('Foro · Ciudad de México');
});
test('the tab names are small enough for a narrow phone', async () => {
  const preference = createAreaPreference(
    memory({ 'selected-area': areas[0]!.id }),
  );
  await preference.hydrate();
  await renderApp({
    routes: { '(tabs)/settings': SettingsRoute },
    stores: { preference },
  });
  const size = () =>
    StyleSheet.flatten(screen.getByText('Buscar').props.style).fontSize;
  const window = Dimensions.get('window');
  const turnTo = (width: number) =>
    act(async () => Dimensions.set({ window: { ...window, width } }));
  await turnTo(360);
  expect(size()).toBe(12);
  await turnTo(320);
  expect(size()).toBe(10);
  await turnTo(window.width);
});
test('the hint of the search field fits on Android', async () => {
  answerCatalog();
  const system = jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ routes: { '(tabs)/search': SearchExperience } });
  await act(async () => router.navigate('/search'));
  await buttonAppears('Filtros');
  const hint = () =>
    screen.getByLabelText('Buscar eventos').props.placeholder as string;
  const window = Dimensions.get('window');
  const turnTo = (size: object) =>
    act(async () => Dimensions.set({ window: { ...window, ...size } }));
  await turnTo({ width: 360, fontScale: 1 });
  expect(hint()).toBe('Eventos, artistas, lugares...');
  await turnTo({ width: 360, fontScale: 2 });
  expect(hint()).toBe('Buscar eventos');
  await turnTo({ width: 320, fontScale: 2 });
  expect(hint()).toBe('Buscar');
  await turnTo({});
  system.restore();
});
test('Mireqo starts again only when its own language changes', () => {
  const phone = (...languages: string[]) =>
    jest.mocked(useLocales).mockReturnValue(
      languages.map((languageCode) => ({
        languageCode,
      })) as ReturnType<typeof useLocales>,
    );
  phone('es', 'en');
  const view = render(<RootLayout />);
  phone('fr', 'es');
  view.rerender(<RootLayout />);
  expect(reloadAppAsync).not.toHaveBeenCalled();
  phone('en', 'es');
  view.rerender(<RootLayout />);
  view.rerender(<RootLayout />);
  expect(reloadAppAsync).toHaveBeenCalledTimes(1);
});
