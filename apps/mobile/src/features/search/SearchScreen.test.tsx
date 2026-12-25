import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SearchScreen } from './SearchScreen';
import { CatalogError } from '../../data/catalog';
import { getDiscoveryContext } from '../../data/discovery-catalog';
import type { DiscoverySession } from '../../data/discovery-session';
import { createRecentSearches } from '../../data/recent-searches';
import { RecentSearchesContext } from '../../data/recent-searches-context';
import { SavedContext } from '../../data/saved-context';
import { createSavedStore } from '../../data/saved-store';
import { getSearchEvents, type SearchScope } from '../../data/search-catalog';
import { areas, context, searchPage } from '../../test/discovery-fixtures';
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../../data/search-catalog', () => ({
  ...jest.requireActual('../../data/search-catalog'),
  getSearchEvents: jest.fn(),
}));
jest.mock('../../data/discovery-catalog', () => ({
  ...jest.requireActual('../../data/discovery-catalog'),
  getDiscoveryContext: jest.fn(),
}));

const search = jest.mocked(getSearchEvents);
const unavailable = () =>
  new CatalogError(
    'UNAVAILABLE',
    'We could not reach the event catalog. Please try again.',
  );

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
  } as DiscoverySession & { selectedArea: (typeof areas)[number] };
}
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  act(() => onlineManager.setOnline(true));
});
beforeEach(() => {
  search.mockReset();
  search.mockImplementation(async (scope) => searchPage(scope, ['Jazz night']));
});
async function setup(data = session(), stored: string[] = []) {
  const values = new Map([['recent-searches', JSON.stringify(stored)]]);
  const recents = createRecentSearches({
    initialize: async () => {},
    read: async (key) => values.get(key) ?? null,
    write: async (key, value) => {
      values.set(key, value);
    },
  });
  await recents.hydrate();
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  await saved.hydrate();
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, networkMode: 'always' },
    },
  });
  const element = (value: typeof data) => (
    <QueryClientProvider client={client}>
      <SavedContext.Provider value={saved}>
        <RecentSearchesContext.Provider value={recents}>
          <SearchScreen data={value} onChangeArea={jest.fn()} />
        </RecentSearchesContext.Provider>
      </SavedContext.Provider>
    </QueryClientProvider>
  );
  const view = render(element(data));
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
  const lastRequest = () => search.mock.calls.at(-1)![0] as SearchScope;
  return {
    view,
    field,
    press,
    has,
    shows,
    submit,
    appears,
    lastRequest,
    recents,
    saved,
    update: (value: typeof data) => view.rerender(element(value)),
  };
}

test('submits only valid searches, remembers them and repeats one after clearing', async () => {
  const screen = await setup();
  screen.submit('j');
  expect(screen.shows(/at least 2 letters or numbers/)).toBe(true);
  expect(search).not.toHaveBeenCalled();
  expect(screen.recents.getSnapshot().items).toEqual([]);

  screen.submit('  Música jazz ');
  await screen.appears('1 event for “Música jazz”');
  expect(screen.lastRequest().search.q).toBe('Música jazz');
  expect(screen.shows(/These are not real listings/)).toBe(true);
  expect(screen.recents.getSnapshot().items).toEqual(['Música jazz']);

  screen.press('Clear search');
  expect(screen.shows('Jazz night')).toBe(false);
  expect(screen.shows('Browse by category')).toBe(true);
  screen.press('Search for Música jazz');
  await screen.appears('Jazz night');
});

test('manages recent searches and applies a category shortcut as a filter', async () => {
  const screen = await setup(session(), ['jazz', 'market']);
  screen.press('Remove jazz from recent searches');
  expect(screen.has('Search for jazz')).toBe(false);
  screen.press('Clear all recent searches');
  expect(screen.has('Clear all recent searches')).toBe(false);
  screen.press('Show Art events');
  await screen.appears('1 event');
  expect(screen.lastRequest().search.category).toEqual(['art']);
  expect(screen.lastRequest().search.q).toBeUndefined();
  expect(screen.has('Filters (1)')).toBe(true);
});

test('typing suggests locally without discarding the results underneath', async () => {
  const screen = await setup(session(), ['musical theatre']);
  screen.submit('jazz');
  await screen.appears('Jazz night');
  fireEvent(screen.field(), 'focus');
  fireEvent.changeText(screen.field(), 'mus');
  expect(screen.shows('Suggestions')).toBe(true);
  expect(screen.has('Suggested search: musical theatre')).toBe(true);
  expect(screen.shows('Jazz night')).toBe(true);
  expect(search).toHaveBeenCalledTimes(1);
  screen.press('Suggested category: Music');
  expect(screen.shows('Suggestions')).toBe(false);
  await waitFor(() =>
    expect(screen.lastRequest().search.category).toEqual(['music']),
  );
  expect(screen.lastRequest().search.q).toBe('jazz');
});

test('filter drafts apply together, dismiss without changes and reset to defaults', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');

  screen.press('Filters');
  screen.press('Category: Music');
  screen.press('Price: Free');
  screen.press('Close filters without applying');
  expect(screen.has('Filters')).toBe(true);
  expect(search).toHaveBeenCalledTimes(1);

  screen.press('Filters');
  expect(
    screen.view.getByRole('button', { name: 'Category: Music' }).props
      .accessibilityState.selected,
  ).toBe(false);
  screen.press('Category: Music');
  screen.press('Category: Art');
  screen.press('Price: Free');
  screen.press('Time: Evening');
  screen.press('Date: Next Week');
  expect(search).toHaveBeenCalledTimes(1);
  screen.press('Apply filters');
  await waitFor(() => expect(search).toHaveBeenCalledTimes(2));
  expect(screen.lastRequest().search).toEqual({
    q: 'jazz',
    date: 'next-week',
    category: ['music', 'art'],
    price: 'free',
    time: 'evening',
  });
  expect(screen.has('Filters (5)')).toBe(true);

  screen.press('Remove filter: Free');
  expect(screen.has('Filters (4)')).toBe(true);
  expect(screen.has('Remove filter: Music')).toBe(true);
  await waitFor(() => expect(screen.lastRequest().search.price).toBe('any'));
  expect(screen.lastRequest().search.time).toBe('evening');

  screen.press('Clear search');
  expect(screen.has('Filters (4)')).toBe(true);
  await waitFor(() => expect(screen.lastRequest().search.q).toBeUndefined());

  screen.press('Filters (4)');
  screen.press('Reset');
  expect(screen.has('Filters (4)')).toBe(true);
  screen.press('Apply filters');
  expect(screen.has('Filters')).toBe(true);
  expect(screen.shows('Browse by category')).toBe(true);
});

test('a custom range starts at the context date and needs a day before applying', async () => {
  const screen = await setup();
  screen.press('Filters');
  screen.press('Date: Custom date');
  const apply = () =>
    screen.view.getByRole('button', { name: 'Apply filters' });
  expect(apply().props.accessibilityState.disabled).toBe(true);
  const day = (name: string) =>
    screen.view.getByRole('button', { name }).props.accessibilityState;
  // The browsing context says it is 18 September 2026, whatever the device says.
  expect(day('Thursday, September 17, 2026').disabled).toBe(true);
  expect(day('Friday, September 18, 2026').disabled).toBe(false);
  expect(day('Previous month').disabled).toBe(true);
  screen.press('Wednesday, September 30, 2026');
  screen.press('Next month');
  screen.press('Friday, October 2, 2026');
  expect(day('Friday, October 2, 2026').selected).toBe(true);
  screen.press('Apply filters');
  await waitFor(() => expect(search).toHaveBeenCalled());
  expect(screen.lastRequest().search).toMatchObject({
    date: 'custom',
    from: '2026-09-30',
    to: '2026-10-02',
  });
  expect(screen.has('Remove filter: Sep 30 – Oct 2')).toBe(true);
});

test('an older response cannot replace a newer search', async () => {
  const pending = new Map<string, () => void>();
  search.mockImplementation(
    (scope) =>
      new Promise((resolve) => {
        pending.set(scope.search.q!, () =>
          resolve(searchPage(scope, [`${scope.search.q} result`])),
        );
      }),
  );
  const screen = await setup();
  screen.submit('first');
  await waitFor(() => expect(pending.has('first')).toBe(true));
  screen.submit('second');
  await waitFor(() => expect(pending.has('second')).toBe(true));
  await act(async () => pending.get('second')!());
  await screen.appears('second result');
  await act(async () => pending.get('first')!());
  expect(screen.shows('first result')).toBe(false);
  expect(screen.shows('second result')).toBe(true);
});

test('the empty state names the query and offers both recoveries', async () => {
  search.mockImplementation(async (scope) => searchPage(scope, []));
  const screen = await setup();
  screen.press('Show Music events');
  screen.submit('polka');
  await screen.appears('No events found');
  expect(screen.shows(/We couldn’t find events matching “polka”/)).toBe(true);
  expect(screen.has('Search again')).toBe(true);
  screen.press('Clear filters');
  expect(screen.has('Filters')).toBe(true);
  await waitFor(() => expect(screen.lastRequest().search.category).toEqual([]));
  expect(screen.lastRequest().search.q).toBe('polka');
});

test('errors and offline state stay recoverable', async () => {
  search.mockRejectedValueOnce(unavailable());
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears(/could not reach the event catalog/);
  act(() => onlineManager.setOnline(false));
  screen.update(session({ isOffline: true }));
  expect(screen.shows(/You’re offline/)).toBe(true);
  screen.press('Try again');
  await screen.appears('Jazz night');
});

test('a rejected context keeps results with the stale message until renewed', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  search.mockRejectedValue(
    new CatalogError(
      'INVALID_REQUEST',
      'This demo catalog changed. Refresh to start again.',
    ),
  );
  screen.update(session({ context: context('coacalco', 'expired') }));
  await screen.appears(/demo catalog changed/);
  expect(screen.shows('Jazz night')).toBe(true);
  expect(screen.shows(/Showing the previous browsing snapshot/)).toBe(true);

  search.mockImplementation(async (scope) => searchPage(scope, ['Fresh jazz']));
  jest
    .mocked(getDiscoveryContext)
    .mockResolvedValue(context('coacalco', 'renewed'));
  screen.press('Restart list');
  await waitFor(() => expect(getDiscoveryContext).toHaveBeenCalled());
  // The session owns the context; it hands the renewed one to the screen.
  screen.update(session({ context: context('coacalco', 'renewed') }));
  await screen.appears('Fresh jazz');
  expect(screen.shows(/previous browsing snapshot/)).toBe(false);
});

test('a failed next page keeps loaded results and can be retried', async () => {
  search.mockImplementationOnce(async (scope) =>
    searchPage(scope, ['First'], 'more', 2),
  );
  search.mockRejectedValueOnce(unavailable());
  search.mockImplementation(async (scope) =>
    searchPage(scope, ['Second'], null, 2),
  );
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('First');
  screen.press('Load more events');
  await waitFor(() => expect(screen.has('Retry loading more')).toBe(true));
  expect(screen.shows('First')).toBe(true);
  screen.press('Retry loading more');
  await screen.appears('Second');
  expect(screen.shows('First')).toBe(true);
  expect(screen.shows('2 events for “jazz”')).toBe(true);
  expect(search.mock.calls.at(-1)![1]).toBe('more');
});

test('results save and open the shared event details', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');
  screen.press('Save Jazz night');
  await waitFor(() =>
    expect(screen.has('Remove Jazz night from Saved')).toBe(true),
  );
  screen.press('Open Jazz night');
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/event',
    params: { id: 'Jazz night' },
  });
});
