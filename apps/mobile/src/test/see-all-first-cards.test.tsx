import { act, fireEvent } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { AppState, FlatList } from 'react-native';
import RootLayout from '../app/_layout';
import TabsLayout from '../app/(tabs)/_layout';
import DiscoverLayout from '../app/(tabs)/(discover)/_layout';
import DiscoverRoute from '../app/(tabs)/(discover)/index';
import EventsRoute from '../app/(tabs)/(discover)/events';
import SearchRoute from '../app/(tabs)/search';
import { areas, context, page, searchPage } from './discovery-fixtures';
import { scrollList } from './scroll-list';

// The whole app over a small catalog, so that the sections of Discover and the
// full lists answer for the same events, like the API does.
const mockPhone = {
  network: (_: object) => {},
  rows: new Map<string, string>(),
};
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({
    isConnected: true,
    isInternetReachable: true,
  }),
  addNetworkStateListener: (listener: (state: object) => void) => {
    mockPhone.network = listener;
    return { remove: () => {} };
  },
}));
jest.mock('../data/preference-sqlite', () => ({
  sqlitePreferences: () => ({
    initialize: async () => {},
    read: async (key: string) => mockPhone.rows.get(key) ?? null,
    write: async (key: string, value: string) => {
      mockPhone.rows.set(key, value);
    },
  }),
}));
jest.mock('../data/saved-sqlite', () => ({
  sqliteSavedStorage: () => ({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  }),
}));

const catalog = Array.from({ length: 96 }, (_, index) => ({
  id: `event-${index + 1}`,
  day: ['today', 'weekend', 'later'][Math.floor(index / 32)]!,
  category: ['outdoors', 'art', 'market', 'music'][index % 4]!,
  free: index % 3 === 1,
}));
// Music events in the catalog, for the case of a short section.
let music = Infinity;
function matching(day: string, category: string[], free: boolean) {
  let left = music;
  return catalog
    .filter((event) => event.category !== 'music' || left-- > 0)
    .filter(
      (event) =>
        (day === 'any' || event.day === day) &&
        (!category.length || category.includes(event.category)) &&
        (!free || event.free),
    )
    .map((event) => event.id);
}

let online = true;
let refuse = false;
let held: (() => void)[] | null = null;
let requests: string[] = [];
let generation = 0;
// Changes an answer, for a catalog or a day that is no longer the same.
type Answer = Record<string, unknown> & {
  items?: Record<string, unknown>[];
  context?: object;
};
const unchanged = (value: Answer): Answer => value;
let alter = unchanged;

function answer(url: URL): object {
  const query = Object.fromEntries(url.searchParams) as Record<string, string>;
  const areaId = query.areaId!;
  if (url.pathname === '/v1/areas') return { items: areas };
  if (url.pathname === '/v1/discovery/context')
    return context(areaId, `generation-${++generation}`);
  const start = Number(query.cursor ?? 0);
  const end = start + Number(query.limit);
  const paged = (ids: string[]) =>
    [ids.slice(start, end), end < ids.length ? String(end) : null] as const;
  if (url.pathname === '/v1/discovery/events') {
    const { collection = '', category, date } = query;
    const [ids, next] = paged(
      matching(
        /today|weekend/.test(collection)
          ? collection
          : date === 'default'
            ? 'any'
            : date!,
        category ? [category] : collection === 'music' ? ['music'] : [],
        collection === 'free',
      ),
    );
    const base = page(
      {
        areaId,
        context: query.context!,
        date: date as 'default',
        category: category as undefined,
        collection: query.collection as undefined,
      },
      '',
      next && `discovery ${next}`,
    );
    const [event] = base.items;
    return {
      ...base,
      items: ids.map((id) => ({ ...event!, id, title: id })),
    };
  }
  const category = url.searchParams.getAll('category');
  const ids = matching(query.date!, category, query.price === 'free');
  const [items, next] = paged(ids);
  return searchPage(
    {
      areaId,
      context: query.context!,
      search: {
        date: query.date as 'any',
        category: category as [],
        price: query.price as 'any',
        time: query.time as 'any',
      },
    },
    items,
    next,
    ids.length,
  );
}

beforeEach(() => {
  online = true;
  refuse = false;
  held = null;
  requests = [];
  generation = 0;
  alter = unchanged;
  music = Infinity;
  mockPhone.rows.clear();
  AppState.currentState = 'active';
  jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: () => {} } as never);
  mockPhone.rows.set('selected-area', 'coacalco');
  globalThis.fetch = jest.fn(async (input: unknown) => {
    const url = new URL(String(input));
    requests.push(url.pathname + url.search);
    if (held) await new Promise<void>((resolve) => held!.push(resolve));
    if (!online) throw new TypeError('Network request failed');
    if (refuse)
      return {
        ok: false,
        status: 400,
        json: async () => ({ code: 'INVALID_REQUEST', message: 'Outdated' }),
      } as Response;
    const body = alter(answer(url) as Answer);
    return { ok: true, status: 200, json: async () => body } as Response;
  });
});
afterEach(() => {
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
});

// Until several turns of the timers bring no new request.
const settle = () =>
  act(async () => {
    for (let quiet = 0, seen = -1; quiet < 5; quiet++) {
      if (seen !== requests.length) quiet = 0;
      seen = requests.length;
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
  });
async function start(interests?: string) {
  if (interests) mockPhone.rows.set('interests', interests);
  renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(discover)/_layout': DiscoverLayout,
      '(tabs)/(discover)/index': DiscoverRoute,
      '(tabs)/(discover)/events': EventsRoute,
      '(tabs)/search': SearchRoute,
      '(tabs)/saved': () => null,
      '(tabs)/settings': () => null,
      'onboarding/index': () => null,
      interests: () => null,
      about: () => null,
      event: () => null,
    },
    { initialUrl: '/' },
  );
  jest.useRealTimers(); // renderRouter turns fake timers on.
  await settle();
  requests = [];
}
async function network(state: boolean) {
  online = state;
  await act(async () =>
    mockPhone.network({ isConnected: state, isInternetReachable: state }),
  );
  await settle();
}
const press = async (name: string) => {
  fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!);
  await settle();
};
const release = async () => {
  const waiting = held!;
  held = null;
  await act(async () => waiting.forEach((answerNow) => answerNow()));
  await settle();
};
const list = () => screen.UNSAFE_getAllByType(FlatList).at(-1)!;
const rows = () => (list().props.data as { id: string }[]).map(({ id }) => id);
const has = (name: string) => !!screen.queryByRole('button', { name });
const shows = (text: string | RegExp) => screen.queryAllByText(text).length > 0;
const loading = () => !!screen.queryByLabelText('Loading events');
const placeholders = () =>
  screen.queryAllByTestId('event-card-placeholder', {
    includeHiddenElements: true,
  }).length;
const ended = () => shows('You’ve explored this selection.');
const ids = (day: string, category: string[] = [], free = false) =>
  matching(day, category, free);

test.each([
  ['See all events', '', ids('any')],
  ['See all happening today', '', ids('today')],
  ['See all this weekend', '', ids('weekend')],
  ['See all free events', '', ids('any', [], true)],
  ['See all music', '', ids('any', ['music'])],
  ['Browse Music', '', ids('any', ['music'])],
  ['See all events', 'Date: Today', ids('today')],
  ['See all music', 'Date: This Weekend', ids('weekend', ['music'])],
])(
  '%s (%s): the events of the section show at once and stay in place',
  async (seeAll, date, expected) => {
    await start();
    if (date) await press(date);
    requests = [];
    held = [];
    await press(seeAll);
    expect(rows()).toEqual(expected.slice(0, 2));
    // More is loading below them, and nothing says how much or that it ended.
    expect(loading()).toBe(true);
    expect(placeholders()).toBe(2);
    expect(shows('Events')).toBe(true);
    expect(shows(/^\d+ events?$/)).toBe(false);
    expect(ended()).toBe(false);
    expect(has('Load more events')).toBe(false);
    expect(shows(/Updating results/)).toBe(false);
    const card = screen.getAllByLabelText(`Open ${rows()[0]}`).at(-1);
    await release();
    expect(rows()).toEqual(expected.slice(0, 6));
    expect(shows(`${expected.length} events`)).toBe(true);
    expect(placeholders()).toBe(0);
    expect(shows('Events')).toBe(false);
    // The same card, not a new one in its place.
    expect(screen.getAllByLabelText(`Open ${rows()[0]}`).at(-1) === card).toBe(
      true,
    );
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain('limit=6');
    // The next page continues the list and not the section.
    await press('Load more events');
    expect(rows()).toEqual(expected.slice(0, 12));
  },
);

test('recommendations show theirs with the count they already know', async () => {
  await start('["music","art"]');
  held = [];
  await press('See all recommendations');
  const expected = ids('any', ['music', 'art']);
  expect(rows()).toEqual(expected.slice(0, 2));
  expect(shows(`${expected.length} events`)).toBe(true);
  expect(placeholders()).toBe(2);
  await release();
  expect(rows()).toEqual(expected.slice(0, 6));
  expect(requests).toHaveLength(1);
});

test('a category without a section, and a section that is complete, load as before', async () => {
  music = 2;
  await start();
  held = [];
  for (const name of ['Browse Art', 'Browse Music']) {
    await press(name);
    expect(rows()).toEqual([]);
    expect(placeholders()).toBe(2);
    await act(async () => router.back());
  }
});

test('nothing more is asked for while only the known events show', async () => {
  await start();
  held = [];
  await press('See all events');
  scrollList(screen, { offset: 900 }, 1600);
  await settle();
  expect(requests).toHaveLength(1);
  await release();
  expect(rows()).toHaveLength(6);
});

test('offline: the known events stay with the error, and the list loads on reconnecting', async () => {
  await start();
  await network(false);
  await press('See all events');
  expect(rows()).toEqual(['event-1', 'event-2']);
  expect(shows(/^You’re offline/)).toBe(true);
  expect(shows(/^Showing previously loaded events\. We could not/)).toBe(true);
  expect(has('Try again')).toBe(true);
  expect(placeholders()).toBe(0);
  expect(ended()).toBe(false);
  requests = [];
  await network(true);
  expect(requests).toHaveLength(1);
  expect(rows()).toHaveLength(6);
  expect(shows('96 events')).toBe(true);
  expect(has('Try again')).toBe(false);
});

test.each(['Try again', 'Load more events'])(
  'after a failure, "%s" loads the list',
  async (action) => {
    await start();
    online = false;
    await press('See all events');
    expect(rows()).toHaveLength(2);
    online = true;
    requests = [];
    held = [];
    await press(action);
    // Loading again looks like loading.
    expect(rows()).toHaveLength(2);
    expect(placeholders()).toBe(2);
    await release();
    expect(rows()).toEqual(ids('any').slice(0, 6));
    expect(requests).toHaveLength(1);
    expect(requests[0]).not.toContain('cursor');
  },
);

test('an outdated snapshot offers to restart the list', async () => {
  await start();
  refuse = true;
  await press('See all events');
  expect(rows()).toHaveLength(2);
  refuse = false;
  await press('Restart list');
  expect(rows()).toHaveLength(6);
  expect(shows(/Updating results|previously loaded/)).toBe(false);
});

test('pull to refresh before the list arrived keeps the known events and says they are older', async () => {
  await start();
  held = [];
  await press('See all events');
  const first = held;
  held = null;
  // The context answers, the lists of the new one wait.
  const pull = list().props.refreshControl.props.onRefresh as () => void;
  await act(async () => {
    pull();
    await Promise.resolve();
    held = [];
  });
  await settle();
  expect(rows()).toEqual(['event-1', 'event-2']);
  expect(shows(/Updating results/)).toBe(true);
  expect(ended()).toBe(false);
  held!.push(...first);
  await release();
  expect(rows()).toEqual(ids('any').slice(0, 6));
  expect(shows(/Updating results/)).toBe(false);
});

test('a filter chosen at once shows only events that match it', async () => {
  await start();
  held = [];
  await press('See all events');
  await press('Filters');
  await press('Category: Art');
  await press('Apply filters');
  expect(rows()).toEqual([]);
  expect(placeholders()).toBe(2);
  await release();
  expect(rows()).toEqual(ids('any', ['art']).slice(0, 6));
});

test('back and again shows the loaded list, without a request', async () => {
  await start();
  await press('See all events');
  await act(async () => router.back());
  requests = [];
  held = [];
  await press('See all events');
  expect(rows()).toHaveLength(6);
  expect(shows('96 events')).toBe(true);
  expect(placeholders()).toBe(0);
  expect(requests).toEqual([]);
});

test('the list replaces the known events when the catalog changed in between', async () => {
  await start();
  held = [];
  await press('See all events');
  // The first event is gone and the second one was cancelled.
  alter = (value) => ({
    ...value,
    total: 95,
    items: value
      .items!.slice(1)
      .map((event, index) =>
        index ? event : { ...event, title: 'New title', status: 'cancelled' },
      ),
  });
  await release();
  expect(rows()).toEqual(ids('any').slice(1, 6));
  expect(shows('New title')).toBe(true);
  expect(shows('event-2')).toBe(false);
  expect(shows('95 events')).toBe(true);
});

test('saving a known event and leaving at once work before the list arrives', async () => {
  await start();
  held = [];
  await press('See all events');
  fireEvent.press(
    screen.getAllByRole('button', { name: /^Save event-1/ }).at(-1)!,
  );
  await act(async () => router.back());
  await settle();
  await release();
  requests = [];
  held = [];
  await press('See all events');
  expect(rows()).toEqual(['event-1', 'event-2']);
  await release();
  expect(rows()).toHaveLength(6);
  expect(requests).toHaveLength(1);
  expect(
    screen.getAllByRole('button', { name: /^Remove event-1/ }).length,
  ).toBeGreaterThan(0);
});

test('a lost answer is repeated behind the known events, and ends as a failure', async () => {
  await start();
  jest.spyOn(globalThis, 'setInterval');
  held = [];
  await press('See all events');
  // The request's own clock, one call for each second.
  const clock = jest
    .mocked(setInterval)
    .mock.calls.find(([, ms]) => ms === 1000)![0] as () => void;
  const seconds = async (count: number) => {
    await act(async () => {
      for (let second = 0; second < count; second++) clock();
    });
    await settle();
  };
  await seconds(8);
  expect(requests).toHaveLength(2);
  await seconds(21);
  layoutHeader();
  toPlaceholders();
  expect(rows()).toEqual(['event-1', 'event-2']);
  expect(placeholders()).toBe(2);
  await seconds(1);
  expect(requests).toHaveLength(2);
  expect(rows()).toEqual(['event-1', 'event-2']);
  expect(placeholders()).toBe(0);
  expect(ended()).toBe(false);
  expect(messages()).toBe(1);
  held = null;
  await press('Retry loading more');
  expect(rows()).toHaveLength(6);
});

test('a new day before the list arrived loads the list of that day', async () => {
  const active: ((state: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _: string,
    listener: (state: string) => void,
  ) => {
    active.push(listener);
    return { remove: () => {} };
  }) as never);
  await start();
  held = [];
  await press('See all events');
  const old = held;
  held = null;
  alter = (value) =>
    value.context
      ? {
          ...value,
          context: {
            ...value.context,
            asOf: '2026-09-19T07:00:00.000Z',
            localDate: '2026-09-19',
            expiresAt: '2026-09-20T07:00:00.000Z',
          },
        }
      : value;
  await act(async () => active.forEach((listener) => listener('active')));
  await settle();
  // The answer of the day before comes last and changes nothing.
  held = old;
  await release();
  expect(rows()).toHaveLength(6);
  expect(shows(/Browsing date Sep 19, 2026/)).toBe(true);
  expect(shows(/Updating results/)).toBe(false);
  expect(requests.at(-1)).toContain('context=generation-2');
});

// Where the reader is, by a header of 400 dp.
const layoutHeader = () =>
  act(() =>
    (
      list().props.ListHeaderComponent as {
        props: { onLayout: (event: object) => void };
      }
    ).props.onLayout({ nativeEvent: { layout: { height: 400 } } }),
  );
const toTop = () => scrollList(screen, { offset: 0 }, 2200);
const toPlaceholders = () => scrollList(screen, { offset: 700 }, 2200);
const messages = () =>
  screen.queryAllByText(/could not reach the event catalog/).length;

test.each([
  ['a failed request', async () => {}],
  ['a lost connection', () => network(false)],
])(
  '%s is told to a reader who has scrolled to the placeholders',
  async (_, before) => {
    await start();
    held = [];
    await press('See all events');
    layoutHeader();
    toPlaceholders();
    await before();
    online = false;
    await release();
    expect(rows()).toHaveLength(2);
    expect(placeholders()).toBe(0);
    expect(messages()).toBe(1);
    expect(ended()).toBe(false);
    // Failing again says so again, in the same place.
    requests = [];
    await press('Retry loading more');
    expect(requests).toHaveLength(1);
    expect(requests[0]).not.toContain('cursor');
    expect(messages()).toBe(1);
    // At the top the header tells it, and the footer no longer does.
    toTop();
    expect(messages()).toBe(1);
    expect(has('Try again')).toBe(true);
    expect(has('Retry loading more')).toBe(false);
    toPlaceholders();
    expect(has('Retry loading more')).toBe(true);
    // Also after a retry, reconnecting loads the list.
    await network(false);
    requests = [];
    await network(true);
    expect(requests).toHaveLength(1);
    expect(rows()).toEqual(ids('any').slice(0, 6));
    expect(has('Retry loading more')).toBe(false);
  },
);

test('an outdated snapshot can be restarted from the placeholders', async () => {
  await start();
  held = [];
  await press('See all events');
  layoutHeader();
  toPlaceholders();
  refuse = true;
  await release();
  refuse = false;
  await press('Restart list');
  expect(rows()).toHaveLength(6);
});

test('a failure after a renewal is told there too', async () => {
  const active: ((state: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _: string,
    listener: (state: string) => void,
  ) => {
    active.push(listener);
    return { remove: () => {} };
  }) as never);
  await start();
  held = [];
  await press('See all events');
  layoutHeader();
  toPlaceholders();
  // The new snapshot arrives; every list of it fails.
  held = null;
  await act(async () => {
    active.forEach((listener) => listener('active'));
    await Promise.resolve();
    online = false;
  });
  await settle();
  expect(requests.at(-1)).toContain('context=generation-2');
  expect(rows()).toEqual(['event-1', 'event-2']);
  expect(placeholders()).toBe(0);
  online = true;
  await press('Retry loading more');
  expect(rows()).toHaveLength(6);
});
