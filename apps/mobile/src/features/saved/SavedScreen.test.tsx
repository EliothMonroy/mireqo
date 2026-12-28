import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { RefreshControl } from 'react-native';
import { SavedScreen } from './SavedScreen';
import { SavedContext } from '../../data/saved-context';
import { RemindersContext } from '../../data/reminders-context';
import {
  emptyKeyValues,
  fakeScheduler,
  testReminders,
  tick,
} from '../../test/reminders-fixtures';
import { createReminders } from '../../data/reminders';
import { createSavedStore } from '../../data/saved-store';
import { summarySnapshot } from '../../domain/saved-event';
import { context, page } from '../../test/discovery-fixtures';
import { CatalogError } from '../../data/catalog';
import { getEventDetails } from '../../data/event-details';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
}));
jest.mock('../../data/event-details', () => ({
  ...jest.requireActual('../../data/event-details'),
  ...jest
    .requireActual<typeof import('../../test/event-details-fixtures')>(
      '../../test/event-details-fixtures',
    )
    .fakeEventDetails(),
}));
const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }, 'Undated')
    .items[0]!,
  ctx.area,
  ctx.demo,
);
const old = {
  ...base,
  event: {
    ...base.event,
    id: 'old',
    title: 'Older event',
    schedule: {
      kind: 'date-only' as const,
      date: '2020-01-01',
      timezone: 'America/Mexico_City' as const,
    },
  },
};
const recent = {
  ...old,
  event: {
    ...old.event,
    id: 'recent',
    title: 'Recent past event',
    schedule: { ...old.event.schedule, date: '2020-02-01' },
  },
};
test('cold hydrated Saved groups undated Upcoming and recent-first Past without area/API dependency', async () => {
  const store = createSavedStore({
    initialize: async () => {},
    read: async () =>
      [base, old, recent].map((s) => ({
        id: s.event.id,
        snapshot: JSON.stringify(s),
      })),
    write: async () => {},
  });
  await store.hydrate();
  const view = render(
    <SavedContext.Provider value={store}>
      <RemindersContext.Provider value={testReminders(store)}>
        <SavedScreen onExplore={jest.fn()} />
      </RemindersContext.Provider>
    </SavedContext.Provider>,
  );
  expect(
    view.getByRole('header', { name: 'Date to be announced' }),
  ).toBeTruthy();
  expect(view.getByText('Undated')).toBeTruthy();
  expect(view.queryByText('Older event')).toBeNull();
  expect(getEventDetails).not.toHaveBeenCalled();
  fireEvent.press(view.getByRole('button', { name: 'Past' }));
  expect(view.queryByText('Undated')).toBeNull();
  const cards = view.getAllByRole('button', { name: /^Open / });
  expect(cards.map((c) => c.props.accessibilityLabel)).toEqual([
    'Open Recent past event',
    'Open Older event',
  ]);
  fireEvent.press(
    view.getByRole('button', { name: 'Remove Recent past event from Saved' }),
  );
  expect(view.queryByText('Recent past event')).toBeNull();
  await act(() => store.settled());
  view.unmount();
});
test('refresh in flight cannot restore an event removed from Saved', async () => {
  const store = createSavedStore({
    initialize: async () => {},
    read: async () => [{ id: base.event.id, snapshot: JSON.stringify(base) }],
    write: async () => {},
  });
  await store.hydrate();
  let resolve!: (value: Awaited<ReturnType<typeof getEventDetails>>) => void;
  jest.mocked(getEventDetails).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const view = render(
    <SavedContext.Provider value={store}>
      <RemindersContext.Provider value={testReminders(store)}>
        <SavedScreen onExplore={jest.fn()} />
      </RemindersContext.Provider>
    </SavedContext.Provider>,
  );
  fireEvent.press(view.getByRole('button', { name: 'Refresh saved details' }));
  await waitFor(() => expect(getEventDetails).toHaveBeenCalled());
  fireEvent.press(
    view.getByRole('button', { name: 'Remove Undated from Saved' }),
  );
  await act(async () =>
    resolve({
      event: base.event,
      area: base.area,
      demo: base.demo,
      details: {
        endsAt: null,
        description: 'Fresh',
        address: null,
        externalUrl: null,
      },
    }),
  );
  expect(
    view.getByText(
      'Keep something to look forward to. Save events as you explore.',
    ),
  ).toBeTruthy();
  expect(store.getSnapshot().entries[base.event.id]).toBeUndefined();
  view.unmount();
});
test('a refresh that is never answered ends with the failure message', async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate'] });
  try {
    jest.mocked(getEventDetails).mockImplementation(
      (_, signal) =>
        new Promise((_resolve, reject) => {
          signal!.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const { view } = await card({
      events: Array.from({ length: 12 }, (_, index) => ({
        ...upcoming,
        event: { ...upcoming.event, id: `next-${index}` },
      })),
    });
    await press(view, 'Refresh saved details');
    // The batch, then ten of its events.
    for (let limit = 0; limit < 2; limit++) {
      expect(view.queryByText(/could not be refreshed/)).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(15_000);
        for (let i = 0; i < 20; i++) await tick();
      });
    }
    expect(
      view.getByText(
        '12 saved events could not be refreshed. Your saved snapshots were kept.',
      ),
    ).toBeTruthy();
    view.unmount();
  } finally {
    jest.useRealTimers();
  }
});

const question = 'Want a reminder before your saved events?';
const upcoming = {
  ...old,
  event: {
    ...old.event,
    id: 'next',
    title: 'Next event',
    status: 'scheduled' as const,
    schedule: { ...old.event.schedule, date: '2999-01-01' },
  },
};
async function card({
  events = [upcoming],
  read = async (): Promise<string | null> => null,
  rows = async () =>
    events.map((s) => ({ id: s.event.id, snapshot: JSON.stringify(s) })),
  onExplore = jest.fn(),
  phone = fakeScheduler('askable'),
  loaded = true,
} = {}) {
  const saved = createSavedStore({
    initialize: async () => {},
    read: rows,
    write: async () => {},
  });
  const keyValues = {
    ...emptyKeyValues(),
    read,
    write: jest.fn(async () => {}),
  };
  const reminders = createReminders(keyValues, saved, phone.scheduler);
  const loading = Promise.all([saved.hydrate(), reminders.hydrate()]);
  if (loaded) await loading;
  const view = render(
    <SavedContext.Provider value={saved}>
      <RemindersContext.Provider value={reminders}>
        <SavedScreen onExplore={onExplore} />
      </RemindersContext.Provider>
    </SavedContext.Provider>,
  );
  return { view, keyValues, reminders, ...phone };
}
const press = (view: ReturnType<typeof render>, name: string) =>
  act(async () => {
    fireEvent.press(view.getByRole('button', { name }));
    await tick();
  });

test.each([
  ['Turn on', '["1-day"]', 1],
  ['Not now', '["off"]', 0],
])('the card answered with %s does not return', async (answer, value, asks) => {
  const { view, keyValues, scheduler } = await card();
  expect(view.getByText(question)).toBeTruthy();
  expect(scheduler.requestPermission).not.toHaveBeenCalled();
  await press(view, answer);
  expect(view.queryByText(question)).toBeNull();
  expect(keyValues.write).toHaveBeenLastCalledWith('reminders', value);
  expect(scheduler.requestPermission).toHaveBeenCalledTimes(asks);
  expect(view.queryByText(/does not allow notifications/)).toBeNull();
  view.unmount();
});
test('a refusal of the card is explained where it was tapped', async () => {
  const phone = fakeScheduler('askable');
  phone.phone.answer = 'denied';
  const { view } = await card({ phone });
  await press(view, 'Turn on');
  expect(view.getByText(/does not allow notifications/)).toBeTruthy();
  await press(view, 'Open phone settings');
  expect(phone.scheduler.openSettings).toHaveBeenCalled();
  view.unmount();
});
test.each([
  ['an answered person', { read: async () => '["off"]' }],
  [
    'an unread choice',
    { read: () => Promise.reject(new Error('unavailable')) },
  ],
  ['no saved events', { events: [] }],
  [
    'only past and undated events',
    { events: [old, base] as (typeof upcoming)[] },
  ],
])('there is no card for %s', async (_, options) => {
  const { view } = await card(options);
  expect(view.queryByText(question)).toBeNull();
  view.unmount();
});

const spinner = (view: ReturnType<typeof render>) =>
  view.UNSAFE_getByType(RefreshControl).props;
const running = { busy: true, disabled: true };
test('a tapped refresh is announced on its button, and a pull joins it', async () => {
  let fail!: () => void;
  jest.mocked(getEventDetails).mockClear();
  jest.mocked(getEventDetails).mockImplementation(
    () =>
      new Promise((_, reject) => {
        fail = () => reject(new CatalogError('UNAVAILABLE', 'x'));
      }),
  );
  const { view } = await card();
  const button = (name: string) => view.getAllByRole('button', { name });
  const state = () =>
    button('Refreshing…').map((node) => node.props.accessibilityState);
  await press(view, 'Refresh saved details');
  expect(state()).toEqual([running]);
  // The spinner would push the screen down on iOS.
  expect(spinner(view).refreshing).toBe(false);
  await act(async () => spinner(view).onRefresh());
  expect(spinner(view).refreshing).toBe(true);
  expect(getEventDetails).toHaveBeenCalledTimes(1);
  await act(async () => {
    fail();
    await tick();
  });
  expect(spinner(view).refreshing).toBe(false);
  expect(button('Refresh saved details')).toHaveLength(1);
  const failure = /1 saved event could not be refreshed/;
  expect(view.getByText(failure)).toBeTruthy();
  // The notice stays while its retry runs, and says so.
  await press(view, 'Retry refresh');
  expect(view.getByText(failure)).toBeTruthy();
  expect(state()).toEqual([running, running]);
  await act(async () => {
    fail();
    await tick();
  });
  view.unmount();
});
test('loading saved events is announced as that', async () => {
  const { view } = await card({
    loaded: false,
    rows: () => new Promise<never>(() => {}),
  });
  expect(
    view.getByRole('progressbar', { name: 'Loading saved events' }),
  ).toBeTruthy();
  view.unmount();
});
test('one unreadable saved event does not hide the others', async () => {
  const { view } = await card({
    rows: async () => [
      { id: 'next', snapshot: JSON.stringify(upcoming) },
      { id: 'broken', snapshot: '{"event":' },
    ],
  });
  expect(view.getByText('Next event')).toBeTruthy();
  expect(
    view.getByText(
      '1 saved event could not be read and cannot be shown. Nothing was deleted from this device.',
    ),
  ).toBeTruthy();
  view.unmount();
});
test('phone settings that do not open are reported', async () => {
  const phone = fakeScheduler('askable');
  phone.phone.answer = 'denied';
  phone.scheduler.openSettings.mockRejectedValue(new Error('no activity'));
  const { view } = await card({ phone });
  await press(view, 'Turn on');
  await press(view, 'Open phone settings');
  expect(view.getByText(/settings could not be opened/i)).toBeTruthy();
  view.unmount();
});
test('an empty Saved leads to Discover', async () => {
  const onExplore = jest.fn();
  const { view } = await card({ events: [], onExplore });
  await press(view, 'Explore Discover');
  expect(onExplore).toHaveBeenCalledTimes(1);
  view.unmount();
});
