import { act, fireEvent, render } from '@testing-library/react-native';
import { Profiler, type ComponentProps } from 'react';
import { AppState, type AppStateStatus, ScrollView } from 'react-native';
import { SavedContext } from '../../data/saved-context';
import { RemindersContext } from '../../data/reminders-context';
import { createSavedStore } from '../../data/saved-store';
import { summarySnapshot, type EventSnapshot } from '../../domain/saved-event';
import { context, page } from '../../test/discovery-fixtures';
import { testReminders } from '../../test/reminders-fixtures';
import type { EventCard } from '../../ui/EventCard';
import { SavedScreen } from './SavedScreen';

const mockCards: string[] = [];
jest.mock('../../ui/EventCard', () => {
  const real = jest.requireActual('../../ui/EventCard');
  return {
    EventCard(props: ComponentProps<typeof EventCard>) {
      mockCards.push(props.event.id);
      return real.EventCard(props);
    },
  };
});
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
}));

const ctx = context();
const start = Date.parse('2026-12-29T18:00:00Z');
const minute = 60_000;
const at = (offset: number) => new Date(start + offset).toISOString();
const timezone = 'America/Mexico_City' as const;
function event(
  id: string,
  schedule: EventSnapshot['event']['schedule'],
  endsAt: string | null = null,
): EventSnapshot {
  const item = page({ areaId: 'coacalco', context: 'x', date: 'default' }, id)
    .items[0]!;
  return {
    ...summarySnapshot({ ...item, schedule }, ctx.area, ctx.demo, at(0)),
    details: { endsAt, description: null, address: null, externalUrl: null },
    refreshedAt: at(0),
  };
}
const ends = (id: string, offset: number) =>
  event(
    id,
    { kind: 'exact', startsAt: at(offset - 120 * minute), timezone },
    at(offset),
  );
const day = (id: string, date: string) =>
  event(id, { kind: 'date-only', date, timezone });
const undated = event('undated', { kind: 'unannounced' });

let listeners: ((state: AppStateStatus) => void)[];
beforeEach(() => {
  jest.useFakeTimers({ now: start });
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    const added = listener as (state: AppStateStatus) => void;
    listeners.push(added);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== added);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
const moveApp = (state: AppStateStatus) =>
  act(() => [...listeners].forEach((listener) => listener(state)));
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
async function settledTimers() {
  await wait(100);
  return jest.getTimerCount();
}

async function saved(snapshots: EventSnapshot[], visible = true) {
  const store = createSavedStore({
    initialize: async () => {},
    read: async () =>
      snapshots.map((s) => ({ id: s.event.id, snapshot: JSON.stringify(s) })),
    write: async () => {},
  });
  await store.hydrate();
  const reminders = testReminders(store);
  const commits = { count: 0 };
  const screen = (visible: boolean) => (
    <SavedContext.Provider value={store}>
      <RemindersContext.Provider value={reminders}>
        <Profiler id="saved" onRender={() => commits.count++}>
          <SavedScreen onExplore={() => {}} visible={visible} />
        </Profiler>
      </RemindersContext.Provider>
    </SavedContext.Provider>
  );
  const view = render(screen(visible));
  mockCards.length = 0;
  commits.count = 0;
  return {
    view,
    store,
    commits,
    show: (visible: boolean) => view.rerender(screen(visible)),
    shown: () =>
      view
        .queryAllByRole('button', { name: /^Open / })
        .map((card) => card.props.accessibilityLabel.slice(5)),
    press: (name: string) =>
      fireEvent.press(view.getByRole('button', { name })),
  };
}

test('an idle minute renders nothing and builds no formatter', async () => {
  const { commits } = await saved([
    ends('soon', 10 * minute),
    day('today', '2026-12-29'),
    day('later', '2027-01-05'),
    undated,
  ]);
  const built = jest.spyOn(Intl, 'DateTimeFormat');
  await wait(minute);
  expect(commits.count).toBe(0);
  expect(mockCards).toEqual([]);
  expect(built).not.toHaveBeenCalled();
});

test('an event leaves Upcoming when it ends, and the scroll view stays', async () => {
  const { shown, press, view } = await saved([
    day('today', '2026-12-29'),
    ends('ending', minute),
    ends('later', 5 * minute),
    undated,
  ]);
  expect(shown()).toEqual(['today', 'ending', 'later', 'undated']);
  // The same scroll view, which therefore keeps its position.
  const scroll = view.UNSAFE_getByType(ScrollView).instance;
  await wait(minute - 1000);
  expect(shown()).toContain('ending');
  await wait(1000);
  expect(shown()).toEqual(['today', 'later', 'undated']);
  press('Past');
  expect(shown()).toEqual(['ending']);
  expect(view.getByText(/ · Ended$/)).toBeTruthy();
  expect(view.UNSAFE_getByType(ScrollView).instance).toBe(scroll);
});

test('undated cards are not mounted again when the last dated event goes', async () => {
  const { view, store, shown } = await saved([ends('ending', minute), undated]);
  const card = () => view.getByRole('button', { name: 'Open undated' });
  const before = card();
  await wait(minute);
  expect(shown()).toEqual(['undated']);
  expect(card()).toBe(before);
  await act(() => store.settled());
});

test('a day passes at midnight where the event is; a midnight that changes nothing renders nothing', async () => {
  // Midnight in Mexico City is 6:00 AM UTC, 12 hours after the start.
  const { shown, press, view, commits } = await saved([
    day('today', '2026-12-29'),
    day('new-year', '2026-12-31'),
  ]);
  await wait(12 * 60 * minute - 1000);
  expect(shown()).toEqual(['today', 'new-year']);
  await wait(1000);
  expect(shown()).toEqual(['new-year']);
  press('Past');
  expect(view.getByText(/ · Date passed$/)).toBeTruthy();
  await settledTimers();
  commits.count = 0;
  await wait(24 * 60 * minute);
  expect(commits.count).toBe(0);
  expect(shown()).toEqual(['today']);
});

test('nothing runs behind another tab, and the first paint on return is right', async () => {
  const { show, shown, store } = await saved([
    ends('ending', minute),
    ends('later', 90 * minute),
  ]);
  show(false);
  expect(await settledTimers()).toBe(0);
  await wait(60 * minute);
  expect(shown()).toEqual(['ending', 'later']);
  // Saved elsewhere meanwhile, after it had already ended.
  act(() => store.toggle(ends('over', 30 * minute)));
  show(true);
  expect(shown()).toEqual(['later']);
  await wait(30 * minute);
  expect(shown()).toEqual([]);
});

test('nothing runs in the background, and returning updates at once', async () => {
  const { shown } = await saved([ends('ending', minute)]);
  await moveApp('inactive');
  expect(await settledTimers()).toBe(1);
  await moveApp('background');
  expect(await settledTimers()).toBe(0);
  jest.setSystemTime(start + 60 * minute);
  await moveApp('active');
  expect(shown()).toEqual([]);
  expect(await settledTimers()).toBe(1);
});

test('a phone clock that jumps forward or back is noticed within a second', async () => {
  const { shown } = await saved([
    ends('ending', minute),
    day('today', '2026-12-29'),
  ]);
  jest.setSystemTime(start + 10 * 24 * 60 * minute);
  await wait(1000);
  expect(shown()).toEqual([]);
  jest.setSystemTime(start);
  await wait(1000);
  expect(shown()).toEqual(['today', 'ending']);
});

test('a tap on a changed event uses the new snapshot', async () => {
  const events = ['a', 'b', 'c'].map((id) => ends(id, 60 * minute));
  const { store, press } = await saved(events);
  const fresh = {
    ...events[1]!,
    details: { ...events[1]!.details!, description: 'New' },
    refreshedAt: at(minute),
  };
  act(() => store.enrich(fresh, store.revision('b')));
  await act(() => store.settled());
  const toggle = jest.spyOn(store, 'toggle');
  press('Remove b from Saved');
  expect(toggle.mock.calls[0]![0]).toBe(fresh);
  await act(() => store.settled());
});

test('an event saved or changed while Saved is shown still leaves on time', async () => {
  const { store, shown } = await saved([ends('later', 90 * minute)]);
  act(() => store.toggle(ends('new', minute)));
  expect(shown()).toEqual(['new', 'later']);
  await wait(minute);
  expect(shown()).toEqual(['later']);
  // A refresh brings an earlier end.
  act(() =>
    store.enrich(
      { ...ends('later', 2 * minute), refreshedAt: at(minute) },
      store.revision('later'),
    ),
  );
  expect(shown()).toEqual(['later']);
  await wait(minute);
  expect(shown()).toEqual([]);
  await act(() => store.settled());
});

test('a change draws only the cards it affects', async () => {
  const events = [
    ends('ending', minute),
    ends('a', 60 * minute),
    ends('b', 60 * minute),
    undated,
  ];
  const { store, show, press, shown } = await saved(events);
  const drawn = () => mockCards.splice(0);
  act(() => store.toggle(ends('new', 30 * minute)));
  await act(() => store.settled());
  expect(drawn()).toEqual(['new']);
  press('Remove a from Saved');
  await act(() => store.settled());
  expect(shown()).toEqual(['ending', 'new', 'b', 'undated']);
  expect(drawn()).toEqual([]);
  // A refresh draws an event once, not again when it is stored.
  act(() =>
    store.enrich({ ...events[2]!, refreshedAt: at(1) }, store.revision('b')),
  );
  await act(() => store.settled());
  expect(drawn()).toEqual(['b']);
  show(false);
  show(true);
  expect(drawn()).toEqual([]);
  await wait(minute);
  expect(shown()).toEqual(['new', 'b', 'undated']);
  expect(drawn()).toEqual([]);
});
