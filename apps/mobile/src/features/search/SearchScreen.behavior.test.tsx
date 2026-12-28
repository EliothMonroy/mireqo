import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlatList, Keyboard, Modal, RefreshControl } from 'react-native';
import { SearchScreen } from './SearchScreen';
import { CatalogError } from '../../data/catalog';
import { getDiscoveryContext } from '../../data/discovery-catalog';
import type { DiscoverySession } from '../../data/discovery-session';
import { createRecentSearches } from '../../data/recent-searches';
import { RecentSearchesContext } from '../../data/recent-searches-context';
import { SavedContext } from '../../data/saved-context';
import { createSavedStore } from '../../data/saved-store';
import { getSearchEvents } from '../../data/search-catalog';
import {
  areas,
  context,
  numbered,
  pagedSearch,
  searchPage,
} from '../../test/discovery-fixtures';
import { scrollList } from '../../test/scroll-list';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../data/search-catalog', () => ({
  ...jest.requireActual('../../data/search-catalog'),
  getSearchEvents: jest.fn(),
}));
jest.mock('../../data/discovery-catalog', () => ({
  ...jest.requireActual('../../data/discovery-catalog'),
  getDiscoveryContext: jest.fn(),
}));

const search = jest.mocked(getSearchEvents);
const rejected = () =>
  new CatalogError('INVALID_REQUEST', 'This demo catalog changed.');
const unavailable = () =>
  new CatalogError('UNAVAILABLE', 'We could not reach the event catalog.');

type Data = DiscoverySession & { selectedArea: (typeof areas)[number] };
function session(over: Partial<DiscoverySession> = {}) {
  return {
    selectedArea: areas[0]!,
    context: context(),
    contextError: null,
    isOffline: false,
    persistenceError: null,
    retryPersistence: jest.fn(),
    refresh: jest.fn(),
    ...over,
  } as Data;
}
const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));
beforeEach(() => {
  search.mockReset();
  search.mockImplementation(async (scope) => searchPage(scope, ['Jazz night']));
  jest.mocked(getDiscoveryContext).mockReset();
});

async function setup(
  storage: Partial<Parameters<typeof createSavedStore>[0]> = {},
) {
  const recents = createRecentSearches({
    initialize: async () => {},
    read: async () => null,
    write: async () => {},
  });
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
    ...storage,
  });
  await Promise.all([recents.hydrate(), saved.hydrate()]);
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, networkMode: 'always' },
    },
  });
  const element = (data: Data) => (
    <QueryClientProvider client={client}>
      <SavedContext.Provider value={saved}>
        <RecentSearchesContext.Provider value={recents}>
          <SearchScreen data={data} onChangeArea={jest.fn()} />
        </RecentSearchesContext.Provider>
      </SavedContext.Provider>
    </QueryClientProvider>
  );
  const view = render(element(session()));
  cleanups.push(() => {
    view.unmount();
    client.clear();
  });
  const field = () => view.getByLabelText('Search events');
  const press = (name: string) =>
    fireEvent.press(view.getByRole('button', { name }));
  const has = (name: string) => !!view.queryByRole('button', { name });
  const shows = (content: string | RegExp) => !!view.queryByText(content);
  const submit = (value: string) => {
    fireEvent(field(), 'focus');
    fireEvent.changeText(field(), value);
    fireEvent(field(), 'submitEditing', { nativeEvent: { text: value } });
  };
  const appears = (content: string | RegExp) =>
    waitFor(() => expect(shows(content)).toBe(true));
  const state = (name: string) =>
    view.getByRole('button', { name }).props.accessibilityState;
  const endReached = () => scrollList(view, { left: 0 });
  const sheet = () => view.UNSAFE_getByType(Modal);
  return {
    view,
    field,
    press,
    has,
    shows,
    submit,
    appears,
    state,
    endReached,
    sheet,
    recents,
    update: (data: Data) => view.rerender(element(data)),
  };
}

test('rows are never shown under a different query, filter or area', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  search.mockImplementation(() => new Promise(() => {}));
  const gone = () => {
    expect(screen.shows('Jazz night')).toBe(false);
    expect(screen.shows(/events? for/)).toBe(false);
  };

  screen.submit('blues');
  gone();
  screen.submit('jazz');
  expect(screen.shows('Jazz night')).toBe(true);
  screen.press('Filters');
  screen.press('Price: Free');
  screen.press('Apply filters');
  gone();
  screen.press('Remove filter: Free');
  expect(screen.shows('Jazz night')).toBe(true);
  screen.update(
    session({ selectedArea: areas[1]!, context: context('tultitlan') }),
  );
  gone();
  // The new area's context has not loaded yet.
  screen.update(session({ selectedArea: areas[1]!, context: undefined }));
  gone();
});

test('late responses for an earlier filter or area are ignored', async () => {
  const pending: (() => void)[] = [];
  search.mockImplementation(
    (scope) =>
      new Promise((resolve) => {
        const name = `${scope.areaId}-${scope.search.price}`;
        pending.push(() => resolve(searchPage(scope, [name])));
      }),
  );
  const screen = await setup();
  screen.submit('jazz');
  screen.press('Filters');
  screen.press('Price: Paid');
  screen.press('Apply filters');
  screen.update(
    session({ selectedArea: areas[1]!, context: context('tultitlan') }),
  );
  await waitFor(() => expect(pending).toHaveLength(3));
  await act(async () => pending[2]!());
  await screen.appears('tultitlan-paid');
  await act(async () => {
    pending[1]!();
    pending[0]!();
  });
  expect(screen.shows('tultitlan-paid')).toBe(true);
  expect(screen.shows('coacalco-paid')).toBe(false);
  expect(screen.shows('coacalco-any')).toBe(false);
});

test('a rejected context does not loop and one restart recovers with state intact', async () => {
  search.mockRejectedValue(rejected());
  const screen = await setup();
  screen.press('Show Art events');
  screen.submit('jazz');
  await screen.appears(/demo catalog changed/);
  const calls = search.mock.calls.length;
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  act(() => screen.endReached());
  expect(search.mock.calls).toHaveLength(calls);
  expect(getDiscoveryContext).not.toHaveBeenCalled();

  search.mockImplementation(async (scope) => searchPage(scope, ['Fresh']));
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValue(context('coacalco', 'renewed'));
  screen.press('Restart list');
  await waitFor(() => expect(getDiscoveryContext).toHaveBeenCalledTimes(1));
  screen.update(session({ context: context('coacalco', 'renewed') }));
  await screen.appears('Fresh');
  expect(screen.field().props.value).toBe('jazz');
  expect(screen.has('Filters (1)')).toBe(true);
});

test('end of list loads a page once and never retries a failed one by itself', async () => {
  search.mockImplementation(async (scope) =>
    searchPage(scope, ['First'], 'more', 2),
  );
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('First');
  search.mockRejectedValue(unavailable());
  act(() => screen.endReached());
  await waitFor(() => expect(screen.has('Retry loading more')).toBe(true));
  expect(search).toHaveBeenCalledTimes(2);
  act(() => screen.endReached());
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  act(() => screen.endReached());
  expect(search).toHaveBeenCalledTimes(2);

  let finish = () => {};
  search.mockImplementation(
    (scope) =>
      new Promise((resolve) => {
        finish = () => resolve(searchPage(scope, ['Second'], null, 2));
      }),
  );
  screen.press('Retry loading more');
  await screen.appears('Loading more events');
  act(() => screen.endReached());
  expect(search).toHaveBeenCalledTimes(3);
  await act(async () => finish());
  await screen.appears('Second');
  act(() => screen.endReached());
  expect(search).toHaveBeenCalledTimes(3);
});

test('results load two screens before the end, once, and not before a search', async () => {
  search.mockImplementation(pagedSearch(20));
  const screen = await setup();
  screen.endReached();
  expect(search).not.toHaveBeenCalled();
  screen.submit('jazz');
  await screen.appears('event-6');
  scrollList(screen.view, { left: 1601 });
  expect(search).toHaveBeenCalledTimes(1);
  scrollList(screen.view, { left: 1600 });
  scrollList(screen.view, { left: 1500 });
  expect(search).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(screen.has('Load more events')).toBe(true));
});

test('submitted text is validated, trimmed and safe to repeat', async () => {
  const screen = await setup();
  for (const value of ['a', '!!', '🎷🎷', 'x'.repeat(81)]) {
    screen.submit(value);
    expect(screen.shows(/at least 2 letters or numbers/)).toBe(true);
  }
  screen.submit('   ');
  expect(screen.shows(/at least 2 letters or numbers/)).toBe(false);
  expect(search).not.toHaveBeenCalled();
  expect(screen.field().props.maxLength).toBe(80);

  screen.submit('jazz 🎷');
  await screen.appears('1 event for “jazz 🎷”');
  screen.submit('  jazz 🎷  ');
  expect(search).toHaveBeenCalledTimes(1);
  expect(screen.recents.getSnapshot().items).toEqual(['jazz 🎷']);
  screen.submit('x'.repeat(80));
  await waitFor(() => expect(search).toHaveBeenCalledTimes(2));
});

test('focus shows suggestions only for unsubmitted text, without running a search', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  fireEvent(screen.field(), 'focus');
  expect(screen.shows('Suggestions')).toBe(false);
  fireEvent.changeText(screen.field(), 'mar');
  expect(screen.has('Suggested category: Market')).toBe(true);
  fireEvent(screen.field(), 'blur');
  expect(screen.shows('Suggestions')).toBe(false);
  expect(screen.field().props.value).toBe('mar');
  expect(screen.shows('1 event for “jazz”')).toBe(true);
  fireEvent(screen.field(), 'focus');
  screen.press('Filters');
  expect(screen.shows('Suggestions')).toBe(false);
  expect(search).toHaveBeenCalledTimes(1);
});

test('every dismissal discards the draft, including after Reset', async () => {
  const screen = await setup();
  screen.press('Show Music events');
  await screen.appears('Jazz night');
  for (const dismiss of [
    () => screen.press('Close filters without applying'),
    () => act(() => screen.sheet().props.onRequestClose()),
  ]) {
    screen.press('Filters (1)');
    expect(screen.state('Filters (1)')).toEqual({ expanded: true });
    screen.press('Reset');
    screen.press('Category: Art');
    dismiss();
    expect(screen.state('Filters (1)')).toEqual({ expanded: false });
    screen.press('Filters (1)');
    expect(screen.state('Category: Music').selected).toBe(true);
    expect(screen.state('Category: Art').selected).toBe(false);
    screen.press('Category: Music');
    expect(screen.state('Category: Music').selected).toBe(false);
    screen.press('Close filters without applying');
  }
  expect(search).toHaveBeenCalledTimes(1);
});

test('context renewal under an open sheet keeps the draft and moves "today"', async () => {
  const screen = await setup();
  screen.press('Filters');
  screen.press('Date: Custom date');
  screen.press('Saturday, September 19, 2026');
  screen.press('Price: Free');
  const next = context('coacalco', 'midnight');
  next.context.localDate = '2026-09-19';
  screen.update(session({ context: next }));
  expect(screen.state('Friday, September 18, 2026').disabled).toBe(true);
  expect(screen.state('Saturday, September 19, 2026').selected).toBe(true);
  expect(screen.state('Price: Free').selected).toBe(true);
  expect(search).not.toHaveBeenCalled();
  screen.press('Apply filters');
  await waitFor(() => expect(search).toHaveBeenCalledTimes(1));
});

test('a renewed context that cannot be searched keeps loaded rows with a retry', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  search.mockRejectedValue(unavailable());
  screen.update(session({ context: context('coacalco', 'next') }));
  await screen.appears(/Showing previously loaded events/);
  expect(screen.shows('Jazz night')).toBe(true);
  expect(screen.has('Try again')).toBe(true);
});

test('a custom day that has passed must be chosen again before applying', async () => {
  const screen = await setup();
  screen.press('Filters');
  screen.press('Date: Custom date');
  screen.press('Friday, September 18, 2026');
  const next = context('coacalco', 'midnight');
  next.context.localDate = '2026-09-19';
  screen.update(session({ context: next }));
  expect(screen.shows('Choose a day.')).toBe(true);
  expect(screen.state('Friday, September 18, 2026').selected).toBe(false);
  expect(screen.state('Apply filters').disabled).toBe(true);
  screen.press('Saturday, September 19, 2026');
  expect(screen.state('Apply filters').disabled).toBe(false);
});

test('searches for everything typed even when the last letters have not rendered', async () => {
  const screen = await setup();
  fireEvent(screen.field(), 'focus');
  fireEvent.changeText(screen.field(), 'ja');
  fireEvent(screen.field(), 'submitEditing', {
    nativeEvent: { text: 'jazz' },
  });
  await screen.appears('1 event for “jazz”');
  expect(screen.field().props.value).toBe('jazz');
});

test('keeps the keyboard for short text and closes it when an event opens', async () => {
  const screen = await setup();
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  cleanups.push(() => dismiss.mockRestore());
  screen.submit('jazz');
  await screen.appears('Jazz night');
  expect(screen.field().props.submitBehavior).toBe('submit');

  dismiss.mockClear();
  screen.submit('j');
  expect(dismiss).not.toHaveBeenCalled();
  fireEvent.press(screen.view.getByText('Jazz night'));
  expect(dismiss).toHaveBeenCalledTimes(1);
});

const passed = 'The date you chose has passed, so it was removed.';
const onDay = (localDate: string) => {
  const value = context('coacalco', localDate);
  value.context.localDate = localDate;
  return session({ context: value });
};
const applyRange = (
  screen: Awaited<ReturnType<typeof setup>>,
  ...days: string[]
) => {
  screen.press('Filters');
  screen.press('Date: Custom date');
  days.forEach(screen.press);
  screen.press('Apply filters');
};
const lastRequest = () => search.mock.calls.at(-1)![0];

test('a passed custom date is removed with a notice until a filter changes', async () => {
  const screen = await setup();
  screen.submit('jazz');
  applyRange(screen, 'Friday, September 18, 2026');
  await screen.appears('Jazz night');
  screen.update(onDay('2026-09-19'));
  await waitFor(() => expect(lastRequest().context).toBe('2026-09-19'));
  expect(lastRequest().search).toMatchObject({ q: 'jazz', date: 'any' });
  expect(lastRequest().search).not.toHaveProperty('from');
  expect(screen.has('Filters')).toBe(true);
  expect(screen.has('Remove filter: Sep 18')).toBe(false);
  expect(screen.shows(passed)).toBe(true);
  screen.press('Filters');
  expect(screen.state('Date: Any date').selected).toBe(true);
  screen.press('Close filters without applying');
  expect(screen.shows(passed)).toBe(true);
  screen.press('Filters');
  screen.press('Category: Art');
  screen.press('Apply filters');
  expect(screen.shows(passed)).toBe(false);
});

test('a passed date that was the only condition leaves the search start', async () => {
  const screen = await setup();
  applyRange(screen, 'Friday, September 18, 2026');
  await screen.appears('Jazz night');
  screen.update(onDay('2026-09-19'));
  expect(screen.shows('Jazz night')).toBe(false);
  expect(screen.shows(passed)).toBe(true);
  expect(screen.has('Show Art events')).toBe(true);
  // A category added from here starts from the filters in effect.
  screen.press('Show Art events');
  expect(screen.has('Filters (1)')).toBe(true);
  expect(screen.shows(passed)).toBe(false);
  await waitFor(() => expect(lastRequest().search.date).toBe('any'));
});

test('a partly passed range uses the remaining days everywhere', async () => {
  const screen = await setup();
  applyRange(
    screen,
    'Friday, September 18, 2026',
    'Sunday, September 20, 2026',
  );
  await screen.appears('Jazz night');
  screen.update(onDay('2026-09-19'));
  await waitFor(() =>
    expect(lastRequest().search).toMatchObject({
      date: 'custom',
      from: '2026-09-19',
      to: '2026-09-20',
    }),
  );
  expect(screen.has('Remove filter: Sep 19 – Sep 20')).toBe(true);
  expect(screen.shows(passed)).toBe(false);
});

test('a renewed context keeps every loaded page', async () => {
  search.mockImplementation(pagedSearch(40));
  const screen = await setup();
  const ids = () =>
    (screen.view.UNSAFE_getByType(FlatList).props.data as { id: string }[]).map(
      (event) => event.id,
    );
  screen.submit('jazz');
  await screen.appears('40 events for “jazz”');
  screen.press('Load more events');
  await waitFor(() => expect(ids()).toEqual(numbered(12)));
  screen.update(session({ context: context('coacalco', 'renewed') }));
  expect(ids()).toEqual(numbered(12));
  await waitFor(() => expect(screen.shows(/Updating results/)).toBe(false));
  expect(lastRequest().context).toBe('renewed');
  expect(ids()).toEqual(numbered(12));
});

test('a removed date stays removed while another area loads or fails', async () => {
  const screen = await setup();
  screen.submit('jazz');
  applyRange(screen, 'Friday, September 18, 2026');
  await screen.appears('Jazz night');
  screen.update(onDay('2026-09-19'));
  await waitFor(() => expect(lastRequest().context).toBe('2026-09-19'));
  for (const contextError of [null, 'Catalog down']) {
    screen.update(
      session({
        selectedArea: areas[1]!,
        context: undefined,
        contextError,
      }),
    );
    expect(screen.has('Filters')).toBe(true);
    expect(screen.has('Remove filter: Sep 18')).toBe(false);
    expect(screen.shows(passed)).toBe(true);
  }
});

test('the spinner shows for a pull only, until the refresh succeeds or fails', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  const control = () => screen.view.UNSAFE_getByType(RefreshControl).props;
  let finish!: (value: ReturnType<typeof context>) => void;
  let fail!: (error: Error) => void;
  jest.mocked(getDiscoveryContext).mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        finish = resolve;
        fail = reject;
      }),
  );
  screen.update(session({ context: context('coacalco', 'foreground') }));
  expect(control().refreshing).toBe(false);
  screen.press('Refresh events');
  await waitFor(() => expect(getDiscoveryContext).toHaveBeenCalledTimes(1));
  expect(control().refreshing).toBe(false);
  await act(async () => finish(context('coacalco', 'renewed')));

  for (const end of [
    () => finish(context('coacalco', 'pulled')),
    () => fail(new Error('Catalog down')),
  ]) {
    const calls = jest.mocked(getDiscoveryContext).mock.calls.length;
    act(() => control().onRefresh());
    await waitFor(() =>
      expect(getDiscoveryContext).toHaveBeenCalledTimes(calls + 1),
    );
    expect(control().refreshing).toBe(true);
    await act(async () => end());
    await waitFor(() => expect(control().refreshing).toBe(false));
  }
});

test('a reload moves nothing around the rows once the header is out of view', async () => {
  search.mockImplementation(pagedSearch(40));
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('40 events for “jazz”');
  const list = () => screen.view.UNSAFE_getByType(FlatList).props;
  const scrollTo = (y: number) => scrollList(screen.view, { offset: y });
  act(() =>
    list().ListHeaderComponent.props.onLayout({
      nativeEvent: { layout: { height: 300 } },
    }),
  );
  scrollTo(301);
  search.mockImplementation(() => new Promise(() => {}));
  screen.update(session({ context: context('coacalco', 'renewed') }));
  expect(screen.shows(/Updating results/)).toBe(false);
  expect(screen.state('Load more events').disabled).toBe(true);
  const calls = search.mock.calls.length;
  act(() => screen.endReached());
  expect(search).toHaveBeenCalledTimes(calls);
  scrollTo(0);
  expect(screen.shows(/Updating results/)).toBe(true);
});

test('another area starts from the top of the results', async () => {
  const top = jest.spyOn(FlatList.prototype, 'scrollToOffset');
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  top.mockClear();
  screen.update(session({ context: context('coacalco', 'renewed') }));
  expect(top).not.toHaveBeenCalled();
  screen.update(
    session({
      selectedArea: areas.find((area) => area.id === 'tultitlan'),
      context: context('tultitlan', 'elsewhere'),
    }),
  );
  expect(top).toHaveBeenCalledWith({ offset: 0, animated: false });
  top.mockRestore();
});

test('a failed save is reported once, not on every result', async () => {
  search.mockImplementation(async (scope) =>
    searchPage(scope, ['one', 'two', 'three']),
  );
  const screen = await setup({
    write: async () => Promise.reject(new Error('disk full')),
  });
  screen.submit('jazz');
  await screen.appears('two');
  await act(async () => screen.press('Save two'));
  await screen.appears(/could not be stored/);
  expect(screen.view.getAllByText(/could not be stored/)).toHaveLength(1);
});
test('a catalog that cannot be reached is reported once', async () => {
  jest.mocked(getDiscoveryContext).mockRejectedValue(unavailable());
  const screen = await setup();
  screen.update(
    session({ context: undefined, contextError: unavailable().message }),
  );
  screen.submit('jazz');
  await screen.appears(unavailable().message);
  await act(async () =>
    screen.view.UNSAFE_getByType(RefreshControl).props.onRefresh(),
  );
  await waitFor(() => expect(screen.has('Retry refresh')).toBe(true));
  expect(
    screen.view.getAllByText(new RegExp(unavailable().message)),
  ).toHaveLength(1);
});
