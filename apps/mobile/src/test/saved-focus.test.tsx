import { act, fireEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';
import MainTabs from '../app/(tabs)/_layout';
import SavedRoute from '../app/(tabs)/saved';
import { RemindersContext } from '../data/reminders-context';
import { SavedContext } from '../data/saved-context';
import { createSavedStore } from '../data/saved-store';
import { summarySnapshot } from '../domain/saved-event';
import { context, page } from './discovery-fixtures';
import { testReminders } from './reminders-fixtures';
import type { EventCard } from '../ui/EventCard';

const mockCards: string[] = [];
jest.mock('../ui/EventCard', () => {
  const real = jest.requireActual('../ui/EventCard');
  return {
    EventCard(props: ComponentProps<typeof EventCard>) {
      mockCards.push(props.event.id);
      return real.EventCard(props);
    },
  };
});

const start = Date.parse('2026-12-29T18:00:00Z');
const hour = 3_600_000;
const day = 24 * hour;
const ctx = context();
const saved = (id: string, days: number) => {
  const item = page({ areaId: 'coacalco', context: 'x', date: 'default' }, id)
    .items[0]!;
  return summarySnapshot(
    {
      ...item,
      schedule: {
        kind: 'exact',
        startsAt: new Date(start + days * day).toISOString(),
        timezone: 'America/Mexico_City',
      },
    },
    ctx.area,
    ctx.demo,
  );
};
beforeEach(() => jest.useFakeTimers({ now: start }));
afterEach(() => jest.useRealTimers());

async function openSaved(initialUrl = '/saved') {
  mockCards.length = 0;
  const store = createSavedStore({
    initialize: async () => {},
    read: async () =>
      [saved('today', 0), saved('next-week', 7)].map((snapshot) => ({
        id: snapshot.event.id,
        snapshot: JSON.stringify(snapshot),
      })),
    write: async () => {},
  });
  await store.hydrate();
  const reminders = testReminders(store);
  renderRouter(
    {
      _layout: () => (
        <SavedContext.Provider value={store}>
          <RemindersContext.Provider value={reminders}>
            <Stack screenOptions={{ headerShown: false }} />
          </RemindersContext.Provider>
        </SavedContext.Provider>
      ),
      '(tabs)/_layout': MainTabs,
      '(tabs)/(discover)/index': () => null,
      '(tabs)/search': () => null,
      '(tabs)/saved': SavedRoute,
      '(tabs)/settings': () => <Text>Settings</Text>,
      event: () => <Text>Details</Text>,
    },
    { initialUrl },
  );
  const shown = () =>
    screen
      .queryAllByLabelText(/^Open /, { includeHiddenElements: true })
      .map((card) => card.props.accessibilityLabel);
  if (initialUrl === '/saved')
    expect(shown()).toEqual(['Open today', 'Open next-week']);
  return { store, shown };
}

test('Saved stops its clock behind another tab and is right on return', async () => {
  const { shown } = await openSaved();
  const ticks = jest.spyOn(Date, 'now');
  const idle = () => {
    ticks.mockClear();
    act(() => jest.advanceTimersByTime(10_000));
    return ticks.mock.calls.length;
  };
  expect(idle()).toBeGreaterThanOrEqual(10);
  await act(async () => router.push('/settings'));
  act(() => jest.advanceTimersByTime(1000));
  expect(idle()).toBeLessThan(10);
  // Opening an event from another tab does not start it.
  await act(async () => router.push('/event'));
  act(() => jest.advanceTimersByTime(1000));
  expect(idle()).toBeLessThan(10);
  await act(async () => router.back());
  act(() => jest.setSystemTime(start + day));
  await act(async () => router.navigate('/saved'));
  expect(shown()).toEqual(['Open next-week']);
  expect(idle()).toBeGreaterThanOrEqual(10);
  ticks.mockRestore();
  fireEvent.press(screen.getByRole('button', { name: 'Past' }));
  expect(shown()).toEqual(['Open today']);
});

// Swiping back on iOS uncovers Saved before it has focus.
test('Saved behind an event it opened is already right before the return', async () => {
  const { store, shown } = await openSaved();
  await act(async () => router.push('/event'));
  act(() => store.toggle(saved('next-week', 7)));
  expect(shown()).toEqual(['Open today']);
  act(() => store.toggle(saved('tomorrow', 1)));
  expect(shown()).toEqual(['Open today', 'Open tomorrow']);
  act(() => {
    jest.setSystemTime(start + day);
    jest.advanceTimersByTime(1000);
  });
  expect(shown()).toEqual(['Open tomorrow']);
  await act(async () => router.back());
  expect(shown()).toEqual(['Open tomorrow']);
  await act(() => store.settled());
});

test('opening Saved, returning to it and opening an event draw each card at most once', async () => {
  await openSaved();
  expect(mockCards).toEqual(['today', 'next-week']);
  mockCards.length = 0;
  await act(async () => router.push('/event'));
  await act(async () => router.back());
  expect(mockCards).toEqual([]);
  await act(async () => router.navigate('/settings'));
  mockCards.length = 0;
  await act(async () => router.navigate('/saved'));
  expect(mockCards.length).toBeLessThanOrEqual(2);
});

// The navigator reports the selected tab one render after the focus.
test('opening Saved for the first time from another tab draws each card once', async () => {
  const { shown } = await openSaved('/settings');
  expect(mockCards).toEqual([]);
  await act(async () => router.navigate('/saved'));
  expect(shown()).toEqual(['Open today', 'Open next-week']);
  expect(mockCards).toEqual(['today', 'next-week']);
});
