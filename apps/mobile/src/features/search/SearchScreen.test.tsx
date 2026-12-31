import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import { Dimensions, Platform } from 'react-native';
import { CatalogError } from '../../data/catalog';
import { getDiscoveryContext } from '../../data/discovery-catalog';
import { getSearchEvents } from '../../data/search-catalog';
import { context, searchPage } from '../../test/discovery-fixtures';
import { session, setup } from '../../test/search-screen';
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../../data/search-catalog');
jest.mock('../../data/discovery-catalog');

const search = jest.mocked(getSearchEvents);
const unavailable = () =>
  new CatalogError(
    'UNAVAILABLE',
    'We could not reach the event catalog. Please try again.',
  );

afterEach(() => act(() => onlineManager.setOnline(true)));
beforeEach(() => {
  search.mockReset();
  search.mockImplementation(async (scope) => searchPage(scope, ['Jazz night']));
});
test('labels a demo, clears a search and repeats it from the recent ones', async () => {
  const screen = await setup();
  screen.submit('  Música jazz ');
  await screen.appears('1 event for “Música jazz”');
  expect(screen.shows(/These are not real listings/)).toBe(true);

  screen.press('Clear search');
  expect(screen.shows('Jazz night')).toBe(false);
  expect(screen.shows('Browse by category')).toBe(true);
  screen.press('Search for Música jazz');
  await screen.appears('Jazz night');
});

test('manages recent searches and applies a category shortcut as a filter', async () => {
  const screen = await setup({ stored: ['jazz', 'market'] });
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
  const screen = await setup({ stored: ['musical theatre'] });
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

test('filter drafts apply together and reset to defaults', async () => {
  const screen = await setup();
  screen.submit('jazz');
  await screen.appears('Jazz night');

  screen.press('Filters');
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
  expect(screen.state('Apply filters').disabled).toBe(true);
  // The browsing context says it is 18 September 2026, whatever the device says.
  expect(screen.state('Thursday, September 17, 2026').disabled).toBe(true);
  expect(screen.state('Friday, September 18, 2026').disabled).toBe(false);
  expect(screen.state('Previous month').disabled).toBe(true);
  screen.press('Wednesday, September 30, 2026');
  screen.press('Next month');
  screen.press('Friday, October 2, 2026');
  expect(screen.state('Friday, October 2, 2026').selected).toBe(true);
  screen.press('Apply filters');
  await waitFor(() => expect(search).toHaveBeenCalled());
  expect(screen.lastRequest().search).toMatchObject({
    date: 'custom',
    from: '2026-09-30',
    to: '2026-10-02',
  });
  expect(screen.has('Remove filter: Sep 30 – Oct 2')).toBe(true);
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

describe('the hint in the field', () => {
  const full = 'Search events, artists, venues...';
  const window = Dimensions.get('window');
  const phone = (width: number, fontScale: number) =>
    act(() => Dimensions.set({ window: { ...window, width, fontScale } }));
  afterEach(() => {
    act(() => Dimensions.set({ window }));
    jest.restoreAllMocks();
  });

  test.each([
    [411, 1, full],
    [411, 1.3, full],
    [360, 1, full],
    [360, 1.3, 'Search events'],
    [320, 1.15, 'Search events'],
    [320, 2, 'Search events'],
  ])(
    'fits on Android, %s wide with text size %s',
    async (width, size, hint) => {
      jest.replaceProperty(Platform, 'OS', 'android');
      phone(width, size);
      const screen = await setup();
      expect(screen.field().props.placeholder).toBe(hint);
    },
  );

  test('leaves room for the button that clears a search', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    // "Search events" needs 190 there, and 188 is left.
    phone(320, 1.9);
    const screen = await setup();
    screen.submit('jazz');
    await screen.appears('Jazz night');
    fireEvent.changeText(screen.field(), '');
    expect(screen.has('Clear search')).toBe(true);
    expect(screen.field().props.placeholder).toBe('Search');
  });

  test('stays whole on an iPhone, which shortens it itself', async () => {
    phone(320, 2);
    const screen = await setup();
    expect(screen.field().props.placeholder).toBe(full);
  });
});
