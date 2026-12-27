import { act, fireEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import MainTabs from '../app/(tabs)/_layout';
import SavedRoute from '../app/(tabs)/saved';
import { RemindersContext } from '../data/reminders-context';
import { SavedContext } from '../data/saved-context';
import { createSavedStore } from '../data/saved-store';
import { summarySnapshot } from '../domain/saved-event';
import { context, page } from './discovery-fixtures';
import { testReminders } from './reminders-fixtures';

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

async function openSaved() {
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
    { initialUrl: '/saved' },
  );
  const shown = () =>
    screen
      .queryAllByLabelText(/^Open /, { includeHiddenElements: true })
      .map((card) => card.props.accessibilityLabel);
  expect(shown()).toEqual(['Open today', 'Open next-week']);
  return { store, shown };
}

test.each([
  ['/settings', () => router.navigate('/saved')],
  ['/event', () => router.back()],
] as const)(
  'Saved stops its clock behind %s and is right on return',
  async (elsewhere, comeBack) => {
    const { shown } = await openSaved();
    const ticks = jest.spyOn(Date, 'now');
    const idle = () => {
      ticks.mockClear();
      act(() => jest.advanceTimersByTime(10_000));
      return ticks.mock.calls.length;
    };
    expect(idle()).toBeGreaterThanOrEqual(10);
    await act(async () => router.push(elsewhere));
    act(() => jest.advanceTimersByTime(1000));
    expect(idle()).toBeLessThan(10);
    act(() => jest.setSystemTime(start + day));
    await act(async () => comeBack());
    expect(shown()).toEqual(['Open next-week']);
    expect(idle()).toBeGreaterThanOrEqual(10);
    ticks.mockRestore();
    fireEvent.press(screen.getByRole('button', { name: 'Past' }));
    expect(shown()).toEqual(['Open today']);
  },
);

test('Saved behind Details keeps its membership current; only time waits for the return', async () => {
  const { store, shown } = await openSaved();
  await act(async () => router.push('/event'));
  act(() => store.toggle(saved('next-week', 7)));
  expect(shown()).toEqual(['Open today']);
  act(() => store.toggle(saved('tomorrow', 1)));
  expect(shown()).toEqual(['Open today', 'Open tomorrow']);
  // A day later: the group follows from the time, so it is as old as the clock.
  act(() => {
    jest.setSystemTime(start + day);
    jest.advanceTimersByTime(1000);
  });
  expect(shown()).toEqual(['Open today', 'Open tomorrow']);
  await act(async () => router.back());
  expect(shown()).toEqual(['Open tomorrow']);
  await act(() => store.settled());
});
