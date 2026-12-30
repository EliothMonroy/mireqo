import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { RefreshControl } from 'react-native';
import {
  hasCalendarWindow,
  openCalendarWindow,
} from '../../data/device-calendar';
import { SavedContext } from '../../data/saved-context';
import { createSavedStore } from '../../data/saved-store';
import type { EventSnapshot } from '../../domain/saved-event';
import { detailsOf, exactAt, savedEvent } from '../../test/discovery-fixtures';
import { testClient } from '../../test/stores';
import { EventDetailsScreen } from './EventDetailsScreen';
jest.mock('../../data/device-calendar');
const calendarWindow = jest.mocked(openCalendarWindow);
beforeEach(() => {
  jest.mocked(hasCalendarWindow).mockReturnValue(true);
  calendarWindow.mockResolvedValue();
});

const summary = savedEvent();
const id = summary.event.id;
const { details } = detailsOf(summary, { description: 'Bring a blanket.' });
const full = (refreshedAt = new Date().toISOString()): EventSnapshot => ({
  ...summary,
  details,
  refreshedAt,
});

const fetchMock = jest.fn();
globalThis.fetch = fetchMock;
/** The next request waits until the test answers it. */
function held() {
  let resolve!: (response: unknown) => void;
  let reject!: (error: Error) => void;
  fetchMock.mockImplementation(
    () =>
      new Promise((done, fail) => {
        resolve = done;
        reject = fail;
      }),
  );
  return {
    answer: () =>
      act(async () =>
        resolve({
          ok: true,
          status: 200,
          json: async () => detailsOf(summary, details),
        }),
      ),
    fail: () => act(async () => reject(new Error('offline'))),
  };
}
beforeEach(() => fetchMock.mockReset());
afterEach(() => {
  onlineManager.setOnline(true);
});

async function open({
  saved = [] as EventSnapshot[],
  preview,
  cached,
  cachedAt,
  read,
}: {
  saved?: EventSnapshot[];
  preview?: EventSnapshot;
  cached?: EventSnapshot;
  cachedAt?: number;
  read?: () => Promise<never>;
} = {}) {
  const rows = new Map(saved.map((s) => [s.event.id, JSON.stringify(s)]));
  const store = createSavedStore({
    initialize: async () => {},
    read:
      read ??
      (async () => [...rows].map(([id, snapshot]) => ({ id, snapshot }))),
    write: async (changes) => {
      for (const { id, value } of changes)
        if (value) rows.set(id, JSON.stringify(value));
        else rows.delete(id);
    },
  });
  await store.hydrate();
  const client = testClient({ networkMode: 'always' });
  if (preview) client.setQueryData(['event-preview', id], preview);
  if (cached)
    client.setQueryData(['event-details', id], cached, { updatedAt: cachedAt });
  const view = render(
    <QueryClientProvider client={client}>
      <SavedContext.Provider value={store}>
        <EventDetailsScreen id={id} onBack={jest.fn()} />
      </SavedContext.Provider>
    </QueryClientProvider>,
  );
  return {
    view,
    store,
    client,
    rows,
    press: (name: string) =>
      act(async () => {
        fireEvent.press(view.getByRole('button', { name }));
      }),
    has: (name: string) => !!view.queryByRole('button', { name }),
    shows: (text: string | RegExp) => !!view.queryByText(text),
    appears: (text: string | RegExp) =>
      waitFor(() => expect(!!view.queryByText(text)).toBe(true)),
    spinning: () => view.UNSAFE_getByType(RefreshControl).props.refreshing,
  };
}

test('removing a saved event offline keeps the page, and it can be saved again', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  // The list it was opened from knows less than the saved copy.
  const screen = await open({
    saved: [full('2026-09-18T12:00:00Z')],
    preview: summary,
  });
  await screen.appears(/Could not refresh event details/);
  await screen.press('Remove one from Saved');
  expect(screen.shows('Bring a blanket.')).toBe(true);
  expect(screen.shows(/could not be loaded/)).toBe(false);
  await screen.press('Save one');
  await act(() => screen.store.settled());
  expect(JSON.parse(screen.rows.get(id)!).details).toEqual(details);
});

test('an unsaved event stays on screen when its preview expires', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  const screen = await open({ preview: summary });
  await screen.appears(/Could not refresh event details/);
  screen.client.removeQueries({ queryKey: ['event-preview'] });
  act(() => onlineManager.setOnline(false));
  await screen.appears(/You’re offline/);
  expect(screen.has('Save one')).toBe(true);
  expect(screen.shows(/could not be loaded/)).toBe(false);
});

test('details on their way are not called missing, and a failure is', async () => {
  const request = held();
  const screen = await open({ preview: summary });
  expect(screen.shows('Loading full details')).toBe(true);
  expect(screen.shows(/Last-known|not been downloaded/)).toBe(false);
  expect(screen.shows('End time not provided')).toBe(false);
  await request.fail();
  await screen.appears(/Last-known summary only/);
  expect(screen.shows(/not been downloaded/)).toBe(true);
  expect(screen.shows('Loading full details')).toBe(false);
});

test('offline, the summary is explained while a request still runs', async () => {
  held();
  onlineManager.setOnline(false);
  const screen = await open({ preview: summary });
  expect(screen.shows(/You’re offline. Last-known summary only/)).toBe(true);
  expect(screen.shows('Loading full details')).toBe(false);
});

test('an event saved while its details load gets them too', async () => {
  const request = held();
  const screen = await open({ preview: summary });
  await screen.press('Save one');
  await request.answer();
  await screen.appears('Bring a blanket.');
  await act(() => screen.store.settled());
  expect(JSON.parse(screen.rows.get(id)!).details).toEqual(details);
});

test('details that arrive after a removal do not save the event again', async () => {
  const request = held();
  const screen = await open({ saved: [summary] });
  await screen.press('Remove one from Saved');
  await request.answer();
  await screen.appears('Bring a blanket.');
  await act(() => screen.store.settled());
  expect(screen.has('Save one')).toBe(true);
  expect(screen.rows.size).toBe(0);
});

test('the pull spinner is for a pull, not for a refresh that starts by itself', async () => {
  const request = held();
  const screen = await open({
    cached: full(),
    cachedAt: Date.now() - 61_000,
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.spinning()).toBe(false);
  await request.answer();
  await act(async () =>
    screen.view.UNSAFE_getByType(RefreshControl).props.onRefresh(undefined),
  );
  expect(screen.spinning()).toBe(true);
  await request.answer();
  await waitFor(() => expect(screen.spinning()).toBe(false));
});

test('a tapped retry says that it is running, without the pull spinner', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  const screen = await open({
    cached: full(),
    cachedAt: Date.now() - 61_000,
  });
  await screen.appears(/Could not refresh event details/);
  const request = held();
  await screen.press('Try again');
  const running = await screen.view.findByRole('button', {
    name: 'Refreshing…',
  });
  expect(running.props.accessibilityState).toEqual({
    busy: true,
    disabled: true,
  });
  expect(screen.spinning()).toBe(false);
  await request.answer();
  await waitFor(() => expect(screen.has('Refreshing…')).toBe(false));
});

test.each([
  ['saved', [summary], 'Your saved event is still here.'],
  ['not saved', [], 'This event is no longer in the catalog.'],
])(
  'an event that is %s and gone from the catalog says so',
  async (_, saved, message) => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    const screen = await open({ saved, preview: summary });
    await screen.appears(new RegExp(message));
    if (!saved.length) expect(screen.shows(/Your saved event/)).toBe(false);
  },
);

test('"Show more" is offered only when there is more', async () => {
  const description = 'Useful information about the evening. '.repeat(8);
  const long = { ...full(), details: { ...details, description } };
  const screen = await open({ cached: long });
  const measured = (lines: number) =>
    act(() =>
      screen.view
        .getByTestId('full-description', { includeHiddenElements: true })
        .props.onTextLayout({ nativeEvent: { lines: Array(lines).fill({}) } }),
    );
  measured(5);
  expect(screen.has('Show more')).toBe(false);
  // A turned phone, or larger text.
  measured(6);
  expect(screen.has('Show more')).toBe(true);
});

test('saving is not called loading once loading has failed', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  const screen = await open({
    preview: summary,
    read: () => Promise.reject(new Error('locked')),
  });
  expect(screen.shows('Saving is not available')).toBe(true);
  expect(screen.shows('Loading saved state…')).toBe(false);
  expect(screen.has('Retry loading')).toBe(true);
});

test('an end time is called not provided only once the details are known', async () => {
  const exact: EventSnapshot = {
    ...summary,
    event: {
      ...summary.event,
      schedule: exactAt(Date.parse('2999-01-01T20:00:00Z')),
    },
  };
  const request = held();
  const screen = await open({ preview: exact });
  expect(screen.shows('Loading full details')).toBe(true);
  expect(screen.shows('End time not provided')).toBe(false);
  await request.fail();
  await screen.appears(/end time and address have not been downloaded/);
  expect(screen.shows('End time not provided')).toBe(false);
  screen.view.unmount();
  const loaded = await open({
    cached: { ...exact, details, refreshedAt: new Date().toISOString() },
  });
  expect(loaded.shows('End time not provided')).toBe(true);
});

test('an event saved again from a newer list keeps its new date over cached details', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  const refreshedAt = new Date(Date.now() - 60_000).toISOString();
  const cached = { ...full(refreshedAt), capturedAt: refreshedAt };
  const screen = await open({ saved: [cached], cached });
  const moved: EventSnapshot = {
    ...summary,
    capturedAt: new Date().toISOString(),
    event: {
      ...summary.event,
      schedule: {
        kind: 'date-only',
        date: '2999-05-04',
        timezone: 'America/Mexico_City',
      },
    },
  };
  act(() => {
    screen.store.toggle(cached);
    screen.store.toggle(moved);
  });
  expect(screen.shows(/May 4, 2999/)).toBe(true);
  expect(screen.shows('Bring a blanket.')).toBe(true);
  // Also after it is removed and saved on this page.
  await screen.press('Remove one from Saved');
  expect(screen.shows(/May 4, 2999/)).toBe(true);
  await screen.press('Save one');
  await act(() => screen.store.settled());
  expect(JSON.parse(screen.rows.get(id)!)).toMatchObject({
    event: moved.event,
    details,
  });
});

test('an answer asked for before a newer list was saved adds details, not its date', async () => {
  const request = held();
  const screen = await open({ preview: summary });
  await new Promise((done) => setTimeout(done, 5));
  const moved: EventSnapshot = {
    ...summary,
    capturedAt: new Date().toISOString(),
    event: {
      ...summary.event,
      schedule: {
        kind: 'date-only',
        date: '2999-05-04',
        timezone: 'America/Mexico_City',
      },
    },
  };
  await new Promise((done) => setTimeout(done, 5));
  act(() => screen.store.toggle(moved));
  await request.answer();
  await screen.appears('Bring a blanket.');
  expect(screen.shows(/May 4, 2999/)).toBe(true);
  await act(() => screen.store.settled());
  expect(JSON.parse(screen.rows.get(id)!)).toMatchObject({
    event: moved.event,
    details,
  });
});

describe('Add to calendar', () => {
  const add = 'Add to calendar';
  const start = Date.now() + 86_400_000;
  const coming = savedEvent({ schedule: exactAt(start) });
  const endsAt = new Date(start + 3_600_000).toISOString();
  const known = (event = coming): EventSnapshot => ({
    ...event,
    details: detailsOf(event, { endsAt }).details,
    refreshedAt: new Date().toISOString(),
  });

  test('waits for the details, then hands over what is shown', async () => {
    let answer = (_: unknown) => {};
    fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const screen = await open({ preview: coming });
    await screen.appears('Loading full details');
    expect(screen.has(add)).toBe(false);
    await act(async () =>
      answer({
        ok: true,
        status: 200,
        json: async () => detailsOf(coming, { endsAt }),
      }),
    );
    await screen.appears(/If the event changes later/);
    await screen.press(add);
    expect(calendarWindow).toHaveBeenCalledTimes(1);
    expect(calendarWindow.mock.calls[0]![0]).toMatchObject({
      title: 'Demo · one',
      time: { startsAt: new Date(start).toISOString(), endsAt },
    });
  });
  test('works offline, and says when no calendar opens', async () => {
    onlineManager.setOnline(false);
    const screen = await open({ saved: [coming] });
    calendarWindow.mockRejectedValueOnce(new Error('No calendar app'));
    await screen.press(add);
    await screen.appears(/could not be opened/);
    await screen.press(add);
    expect(screen.shows(/could not be opened/)).toBe(false);
  });
  test('is not offered for a cancelled event or without the window', async () => {
    const cached = known(
      savedEvent({ schedule: exactAt(start), status: 'cancelled' }),
    );
    expect((await open({ cached })).has(add)).toBe(false);
    expect((await open({ cached: known() })).has(add)).toBe(true);
    jest.mocked(hasCalendarWindow).mockReturnValue(false);
    expect((await open({ cached: known() })).has(add)).toBe(false);
  });
});
