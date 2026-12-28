import { act, fireEvent, render } from '@testing-library/react-native';
import { RefreshControl } from 'react-native';
import { SavedScreen } from './SavedScreen';
import { SavedContext } from '../../data/saved-context';
import { RemindersContext } from '../../data/reminders-context';
import { fakeScheduler, tick } from '../../test/reminders-fixtures';
import { memory, savedStore } from '../../test/stores';
import { createReminders } from '../../data/reminders';
import { createSavedStore, type SavedStorage } from '../../data/saved-store';
import type { EventSnapshot } from '../../domain/saved-event';
import { detailsOf, savedEvent } from '../../test/discovery-fixtures';
import { CatalogError } from '../../data/catalog';
import { getEventDetails } from '../../data/event-details';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
}));
jest.mock('../../data/event-details');
const dated = (id: string, title: string, date: string) =>
  savedEvent({
    id,
    title,
    schedule: { kind: 'date-only', date, timezone: 'America/Mexico_City' },
  });
const undated = savedEvent({ id: 'undated', title: 'Undated' });
const old = dated('old', 'Older event', '2020-01-01');
const recent = dated('recent', 'Recent past event', '2020-02-01');
const upcoming = dated('next', 'Next event', '2999-01-01');

const question = 'Want a reminder before your saved events?';
const storeReading = (read: SavedStorage['read']) =>
  createSavedStore({ initialize: async () => {}, read, write: async () => {} });
async function card({
  events = [upcoming] as EventSnapshot[],
  read = async (): Promise<string | null> => null,
  saved = savedStore(events),
  onExplore = jest.fn(),
  phone = fakeScheduler('askable'),
  loaded = true,
} = {}) {
  const keyValues = { ...memory(), read };
  const reminders = createReminders(keyValues, saved, phone.scheduler);
  const loading = Promise.all([saved.hydrate(), reminders.hydrate()]);
  await (loaded ? loading : tick());
  const view = render(
    <SavedContext.Provider value={saved}>
      <RemindersContext.Provider value={reminders}>
        <SavedScreen onExplore={onExplore} />
      </RemindersContext.Provider>
    </SavedContext.Provider>,
  );
  return { view, keyValues, ...phone };
}
const press = (view: ReturnType<typeof render>, name: string) =>
  act(async () => {
    fireEvent.press(view.getByRole('button', { name }));
    await tick();
  });

beforeEach(() => jest.mocked(getEventDetails).mockReset());

test('Saved groups undated Upcoming and recent-first Past without asking for details', async () => {
  const { view } = await card({ events: [undated, old, recent] });
  expect(
    view.getByRole('header', { name: 'Date to be announced' }),
  ).toBeTruthy();
  expect(view.getByText('Undated')).toBeTruthy();
  expect(view.queryByText('Older event')).toBeNull();
  expect(getEventDetails).not.toHaveBeenCalled();
  await press(view, 'Past');
  expect(view.queryByText('Undated')).toBeNull();
  const cards = view.getAllByRole('button', { name: /^Open / });
  expect(cards.map((c) => c.props.accessibilityLabel)).toEqual([
    'Open Recent past event',
    'Open Older event',
  ]);
  await press(view, 'Remove Recent past event from Saved');
  expect(view.queryByText('Recent past event')).toBeNull();
});
test('a refresh says how many events it missed, until a later one gets them', async () => {
  jest
    .mocked(getEventDetails)
    .mockRejectedValueOnce(new CatalogError('NOT_FOUND', 'x'))
    .mockRejectedValueOnce(new CatalogError('UNAVAILABLE', 'x'));
  const { view } = await card({ events: [upcoming, old] });
  await press(view, 'Refresh saved details');
  expect(
    view.getByText(
      '2 saved events could not be refreshed. Current details are unavailable for some events. Your saved snapshots were kept.',
    ),
  ).toBeTruthy();
  jest
    .mocked(getEventDetails)
    .mockImplementation(async (id) => detailsOf(id === 'old' ? old : upcoming));
  await press(view, 'Retry refresh');
  expect(view.queryByText(/could not be refreshed/)).toBeNull();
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
});
test('a refusal of the card is explained where it was tapped', async () => {
  const phone = fakeScheduler('askable');
  phone.phone.answer = 'denied';
  const { view } = await card({ phone });
  await press(view, 'Turn on');
  expect(view.getByText(/does not allow notifications/)).toBeTruthy();
  await press(view, 'Open phone settings');
  expect(phone.scheduler.openSettings).toHaveBeenCalled();
});
test.each([
  ['an answered person', { read: async () => '["off"]' }],
  [
    'an unread choice',
    { read: () => Promise.reject(new Error('unavailable')) },
  ],
  ['no saved events', { events: [] }],
  ['only past and undated events', { events: [old, undated] }],
])('there is no card for %s', async (_, options) => {
  const { view } = await card(options);
  expect(view.queryByText(question)).toBeNull();
});

const spinner = (view: ReturnType<typeof render>) =>
  view.UNSAFE_getByType(RefreshControl).props;
const running = { busy: true, disabled: true };
test('a tapped refresh is announced on its button, and a pull joins it', async () => {
  let fail!: () => void;
  jest
    .mocked(getEventDetails)
    .mockReset()
    .mockImplementation(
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
});
test('loading saved events is announced as that', async () => {
  const { view } = await card({
    loaded: false,
    saved: storeReading(() => new Promise(() => {})),
  });
  expect(
    view.getByRole('progressbar', { name: 'Loading saved events' }),
  ).toBeTruthy();
});
test('one unreadable saved event does not hide the others', async () => {
  const { view } = await card({
    saved: storeReading(async () => [
      { id: 'next', snapshot: JSON.stringify(upcoming) },
      { id: 'broken', snapshot: '{"event":' },
    ]),
  });
  expect(view.getByText('Next event')).toBeTruthy();
  expect(
    view.getByText(
      '1 saved event could not be read and cannot be shown. Nothing was deleted from this device.',
    ),
  ).toBeTruthy();
});
test('phone settings that do not open are reported', async () => {
  const phone = fakeScheduler('askable');
  phone.phone.answer = 'denied';
  phone.scheduler.openSettings.mockRejectedValue(new Error('no activity'));
  const { view } = await card({ phone });
  await press(view, 'Turn on');
  await press(view, 'Open phone settings');
  expect(view.getByText(/settings could not be opened/i)).toBeTruthy();
});
test('an empty Saved says what it is for and leads to Discover', async () => {
  const onExplore = jest.fn();
  const { view } = await card({ events: [], onExplore });
  expect(
    view.getByText(
      'Keep something to look forward to. Save events as you explore.',
    ),
  ).toBeTruthy();
  await press(view, 'Explore Discover');
  expect(onExplore).toHaveBeenCalledTimes(1);
});
