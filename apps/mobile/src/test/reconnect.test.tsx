import { act, fireEvent } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ComponentType } from 'react';
import {
  AppState,
  FlatList,
  ScrollView,
  type AppStateStatus,
} from 'react-native';
import RootLayout from '../app/_layout';
import TabsLayout from '../app/(tabs)/_layout';
import DiscoverLayout from '../app/(tabs)/(discover)/_layout';
import DiscoverRoute from '../app/(tabs)/(discover)/index';
import EventsRoute from '../app/(tabs)/(discover)/events';
import SearchRoute from '../app/(tabs)/search';
import EventRoute from '../app/event';
import {
  areas,
  context,
  detailsOf,
  page,
  pagedSearch,
  savedEvent,
} from './discovery-fixtures';

// The whole app with its real providers, so that the phone's network events and
// the app's request settings are tested together. Only native code and `fetch`
// are replaced.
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
jest.mock('../data/saved-sqlite');

const unreachable = 'We could not reach the event catalog. Please try again.';
let online = true;
// Answers the server gives instead of its usual ones, by a part of the URL.
let answers: [string, number, object][] = [];
// Requests wait here while it is set.
let held: (() => void)[] | null = null;
let requests: string[] = [];
let generation = 0;
const appState = new Set<(state: AppStateStatus) => void>();

async function answer(url: URL): Promise<object> {
  const query = Object.fromEntries(url.searchParams) as Record<string, string>;
  const areaId = query.areaId ?? 'coacalco';
  if (url.pathname === '/v1/areas') return { items: areas };
  if (url.pathname === '/v1/discovery/context')
    return context(areaId, `generation-${++generation}`);
  if (url.pathname === '/v1/discovery/events')
    return page(
      {
        areaId,
        context: query.context!,
        date: query.date as 'default',
        collection: query.collection as undefined,
      },
      'preview',
      'more',
    );
  if (url.pathname === '/v1/search/events')
    return pagedSearch(20)(
      {
        areaId,
        context: query.context!,
        search: { q: query.q } as { q: string },
      },
      query.cursor ?? null,
      Number(query.limit),
    );
  const id = decodeURIComponent(url.pathname.split('/')[3]!);
  return detailsOf(savedEvent({ id }), { description: 'All about it' });
}

beforeEach(() => {
  online = true;
  answers = [];
  held = null;
  requests = [];
  generation = 0;
  mockPhone.rows.clear();
  mockPhone.rows.set('selected-area', 'coacalco');
  appState.clear();
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState.add(listener as (state: AppStateStatus) => void);
    return {
      remove: () =>
        appState.delete(listener as (state: AppStateStatus) => void),
    } as ReturnType<typeof AppState.addEventListener>;
  });
  globalThis.fetch = jest.fn(async (input: unknown) => {
    const url = new URL(String(input));
    requests.push(url.pathname + url.search);
    if (held) await new Promise<void>((resolve) => held!.push(resolve));
    if (!online) throw new TypeError('Network request failed');
    const [, status = 200, body = await answer(url)] =
      answers.find(([part]) => String(input).includes(part)) ?? [];
    return { ok: status < 400, status, json: async () => body } as Response;
  });
});
afterEach(() => {
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
});

// Until several turns of the timers bring no new request: queries report what
// happened to them in a timer of their own.
const settle = () =>
  act(async () => {
    for (let quiet = 0, seen = -1; quiet < 5; quiet++) {
      if (seen !== requests.length) quiet = 0;
      seen = requests.length;
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
  });
async function start(url = '/') {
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
      event: EventRoute,
    },
    { initialUrl: url },
  );
  jest.useRealTimers(); // renderRouter turns fake timers on.
  await settle();
}
async function network(state: boolean) {
  online = state;
  await act(async () =>
    mockPhone.network({ isConnected: state, isInternetReachable: state }),
  );
  await settle();
}
async function app(state: AppStateStatus) {
  AppState.currentState = state;
  await act(async () => [...appState].forEach((listener) => listener(state)));
  await settle();
}
const press = async (name: string | RegExp) => {
  fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!);
  await settle();
};
const shows = (text: string | RegExp) => screen.queryAllByText(text).length > 0;
const errors = () => screen.queryAllByText(new RegExp(unreachable)).length;
const cards = () => screen.queryAllByLabelText(/^Open /).length;
const rows = () =>
  screen.UNSAFE_getAllByType(FlatList).at(-1)!.props.data as unknown[];
const pull = async (list: ComponentType<any> = FlatList) => {
  const { refreshControl } = screen.UNSAFE_getAllByType(list).at(-1)!.props;
  await act(async () => refreshControl.props.onRefresh());
  await settle();
};
const release = async () => {
  const waiting = held!;
  held = null;
  await act(async () => waiting.forEach((answerNow) => answerNow()));
  await settle();
};
// Lets only this request go on. For `held` set before the first request.
const answerTo = async (part: string) => {
  const index = requests.findIndex((url) => url.includes(part));
  await act(async () => held![index]!());
  await settle();
};
const contexts = () => requests.filter((url) => url.includes('/context'));
// The browsing contexts that the sections on screen were asked for with.
const generations = () => [
  ...new Set(
    requests
      .filter((url) => url.startsWith('/v1/discovery/events'))
      .map((url) => new URL(url, 'http://api').searchParams.get('context')),
  ),
];
const failedSections = async () => {
  await start();
  await network(false);
  await press('Tomorrow');
  expect(errors()).toBeGreaterThan(1);
  requests = [];
  return errors();
};
async function openList() {
  await start();
  await press('See all events');
  expect(rows()).toHaveLength(6);
}
async function search(text: string) {
  await act(async () => router.navigate('/search'));
  const field = screen.getByLabelText('Search events');
  fireEvent.changeText(field, text);
  fireEvent(field, 'submitEditing', { nativeEvent: { text } });
  await settle();
}

describe('content that failed without a connection loads when it is back', () => {
  test('a launch', async () => {
    online = false;
    await start();
    await network(false);
    expect(errors()).toBe(1);
    requests = [];
    await network(true);
    expect(errors()).toBe(0);
    expect(cards()).toBe(5);
    // Areas, context and the sections, each once.
    expect(new Set(requests).size).toBe(requests.length);
  });

  test('every section of Discover, each with one request', async () => {
    await start();
    await network(false);
    requests = [];
    await press('Tomorrow');
    const sections = requests.length;
    expect(sections).toBeGreaterThan(1);
    expect(errors()).toBe(sections);
    requests = [];
    await network(true);
    expect(errors()).toBe(0);
    expect(cards()).toBe(sections);
    expect(requests).toHaveLength(sections);
  });

  test('a full list', async () => {
    await start();
    await network(false);
    await press('See all events');
    expect(errors()).toBe(1);
    requests = [];
    await network(true);
    expect(errors()).toBe(0);
    expect(rows()).toHaveLength(6);
    expect(requests).toHaveLength(1);
  });

  test('a search, without touching what is being typed', async () => {
    await start();
    await network(false);
    await search('music');
    expect(errors()).toBe(1);
    const field = screen.getByLabelText('Search events');
    fireEvent(field, 'focus');
    fireEvent.changeText(field, 'music fest');
    requests = [];
    await network(true);
    expect(shows('20 events for “music”')).toBe(true);
    expect(requests).toHaveLength(1);
    // The same field, so it keeps the keyboard and the screen reader.
    expect(screen.getByLabelText('Search events')).toBe(field);
    expect(field.props.value).toBe('music fest');
  });

  test('Event Details', async () => {
    await start();
    await network(false);
    await act(async () =>
      router.push({ pathname: '/event', params: { id: 'demo:coacalco:1' } }),
    );
    await settle();
    expect(shows(/This event could not be loaded/)).toBe(true);
    requests = [];
    await network(true);
    expect(shows(/This event could not be loaded/)).toBe(false);
    expect(shows('All about it')).toBe(true);
    expect(requests).toHaveLength(1);
  });

  test.each([
    ['a full list', openList],
    [
      'Search',
      async () => {
        await start();
        await search('music');
      },
    ],
  ])(
    'a failed refresh of %s: its rows stay and its message leaves',
    async (_, open) => {
      await open();
      await press('Load more events');
      expect(rows()).toHaveLength(12);
      await network(false);
      await pull();
      expect(
        screen.getByRole('button', { name: 'Retry refresh' }),
      ).toBeTruthy();
      expect(rows()).toHaveLength(12);
      await network(true);
      expect(screen.queryAllByText(/^Retry refresh$/)).toHaveLength(0);
      expect(errors()).toBe(0);
      expect(rows()).toHaveLength(12);
    },
  );
});

describe('a launch asks for the context of the stored area with the areas', () => {
  test('and for nothing twice', async () => {
    held = [];
    await start();
    expect(requests).toEqual([
      '/v1/areas',
      '/v1/discovery/context?areaId=coacalco',
    ]);
    await release();
    expect(cards()).toBe(5);
    expect(errors()).toBe(0);
    expect(requests).toHaveLength(7);
    expect(new Set(requests).size).toBe(7);
  });

  test.each([
    ['areas', 'context'],
    ['context', 'areas'],
  ])('whichever is answered first: %s', async (first, second) => {
    held = [];
    await start();
    await answerTo(first);
    expect(cards()).toBe(0);
    await answerTo(second);
    await release();
    expect(cards()).toBe(5);
    expect(requests).toHaveLength(7);
  });

  test('but not without a stored area', async () => {
    mockPhone.rows.delete('selected-area');
    await start();
    expect(requests).toEqual(['/v1/areas']);
  });

  test.each([
    ['Try loading areas again', () => press('Try loading areas again')],
    [
      'a return from the background',
      async () => {
        await app('background');
        await app('active');
      },
    ],
  ])(
    'and for a new one after the areas failed: %s',
    async (_, askAgain: () => Promise<void>) => {
      answers = [['/v1/areas', 503, {}]];
      held = [];
      await start();
      await answerTo('/context');
      await release();
      expect(contexts()).toHaveLength(1);
      expect(errors()).toBe(1);
      expect(cards()).toBe(0);
      answers = [];
      requests = [];
      await askAgain();
      expect(errors()).toBe(0);
      expect(cards()).toBe(5);
      expect(requests).toHaveLength(7);
      expect(generations()).toEqual(['generation-2']);
    },
  );

  test.each([
    ['29 seconds away keep it', 29, 1],
    ['31 seconds away bring a new one', 31, 2],
    ['8 hours away bring a new one', 8 * 3600, 2],
  ])('and when the areas arrive late, %s', async (_, seconds, asked) => {
    held = [];
    await start();
    await answerTo('/context');
    await app('background');
    const later = Date.now() + seconds * 1000;
    jest.spyOn(Date, 'now').mockImplementation(() => later);
    await app('active');
    await release();
    expect(cards()).toBe(5);
    expect(contexts()).toHaveLength(asked);
    expect(generations()).toEqual([`generation-${asked}`]);
  });

  test('and for a new one when the areas fail just as the app comes back', async () => {
    held = [];
    answers = [['/v1/areas', 503, {}]];
    await start();
    await answerTo('/context');
    await app('background');
    const later = Date.now() + 8 * 3_600_000;
    jest.spyOn(Date, 'now').mockImplementation(() => later);
    await act(async () => {
      held![0]!();
      held = null;
      // The failure is known, but not on screen yet.
      for (let turn = 0; turn < 30; turn++) await Promise.resolve();
      answers = [];
      AppState.currentState = 'active';
      [...appState].forEach((listener) => listener('active'));
    });
    await settle();
    expect(errors()).toBe(0);
    expect(cards()).toBe(5);
    expect(generations()).toEqual(['generation-2']);
  });

  test('and again when only the early one failed', async () => {
    held = [];
    answers = [['/context', 503, {}]];
    await start();
    await answerTo('/context');
    expect(errors()).toBe(0);
    answers = [];
    await release();
    expect(errors()).toBe(0);
    expect(cards()).toBe(5);
    expect(contexts()).toHaveLength(2);
  });

  test.each([
    ['areas', 'context'],
    ['context', 'areas'],
  ])(
    'an area that is no longer offered leads to the choice, without an error: %s first',
    async (first, second) => {
      mockPhone.rows.set('selected-area', 'obsolete');
      answers = [['/context?areaId=obsolete', 404, {}]];
      held = [];
      await start();
      await answerTo(first);
      expect(errors()).toBe(0);
      await answerTo(second);
      await release();
      expect(errors()).toBe(0);
      expect(contexts()).toHaveLength(1);
      await press(/^Choose coacalco/);
      expect(errors()).toBe(0);
      expect(cards()).toBe(5);
    },
  );
});

describe('no request that does not help', () => {
  test('when nothing failed', async () => {
    await openList();
    requests = [];
    await network(false);
    await network(true);
    expect(requests).toEqual([]);
  });

  test('a failed next page keeps its button instead of loading every page again', async () => {
    await openList();
    await press('Load more events');
    await network(false);
    await press('Load more events');
    requests = [];
    await network(true);
    expect(requests).toEqual([]);
    expect(rows()).toHaveLength(12);
    await press('Retry loading more');
    expect(rows()).toHaveLength(18);
    expect(requests).toHaveLength(1);
  });

  test.each([
    ['a refused request', 400, {}],
    ['an unknown event', 404, {}],
    ['an answer that the app cannot read', 200, { event: 'broken' }],
  ])('%s is not asked for again', async (_, status, body) => {
    answers = [['/v1/events/', status, body]];
    await start('/event?id=demo:coacalco:1');
    expect(requests.some((url) => url.startsWith('/v1/events/'))).toBe(true);
    await network(false);
    requests = [];
    await network(true);
    expect(requests).toEqual([]);
  });

  test('a connection that keeps changing does not add to a request under way', async () => {
    await start();
    await network(false);
    await press('See all events');
    requests = [];
    held = [];
    for (let change = 0; change < 5; change++) {
      await network(true);
      await network(false);
    }
    expect(requests).toHaveLength(1);
    online = true;
    await release();
    expect(rows()).toHaveLength(6);
    expect(requests).toHaveLength(1);
  });

  test('in the background; returning to the app loads what failed', async () => {
    await failedSections();
    await app('background');
    requests = [];
    for (let change = 0; change < 5; change++) {
      await network(true);
      await network(false);
    }
    await network(true);
    expect(requests).toEqual([]);
    await app('active');
    expect(errors()).toBe(0);
    expect(cards()).toBeGreaterThan(1);
  });

  test.each([
    ['Event Details', '/event?id=demo:coacalco:1', 'All about it'],
    ['a launch', '/', 'A little closer to what’s on.'],
  ])(
    'returning to the app also loads %s that failed',
    async (_, url, content) => {
      online = false;
      await start(url);
      await network(false);
      await app('background');
      await network(true);
      expect(shows(content)).toBe(false);
      await app('active');
      expect(shows(content)).toBe(true);
    },
  );
});

describe('unfavourable moments', () => {
  test('a server that stays down is asked once for each reconnect', async () => {
    const sections = await failedSections();
    answers = [['/v1/', 503, {}]];
    for (let change = 1; change <= 5; change++) {
      await network(true);
      expect(requests).toHaveLength(change * sections);
      await network(false);
    }
    expect(errors()).toBe(sections);
    expect(screen.getAllByRole('button', { name: /^Retry / })).toHaveLength(
      sections,
    );
  });

  test('only the section that failed is asked for', async () => {
    await start();
    answers = [['collection=music', 503, {}]];
    await press('Tomorrow');
    expect(errors()).toBe(1);
    answers = [];
    await network(false);
    requests = [];
    await network(true);
    expect(errors()).toBe(0);
    expect(requests).toEqual([expect.stringContaining('collection=music')]);
  });

  test('Retry pressed as the connection returns adds no request', async () => {
    const sections = await failedSections();
    online = true;
    held = [];
    const buttons = screen.getAllByRole('button', { name: /^Retry / });
    await act(async () => {
      mockPhone.network({ isConnected: true, isInternetReachable: true });
      buttons.forEach((button) => fireEvent.press(button));
    });
    await release();
    expect(requests).toHaveLength(sections);
    expect(errors()).toBe(0);
  });

  test('another area and another date chosen meanwhile', async () => {
    await start();
    await network(false);
    await press(/^Change area/);
    await press(/^Choose tultitlan/);
    expect(errors()).toBe(1);
    requests = [];
    held = [];
    await network(true);
    await press('Tomorrow');
    await release();
    expect(errors()).toBe(0);
    expect(cards()).toBeGreaterThan(1);
    expect(requests.every((url) => url.includes('tultitlan'))).toBe(true);
    expect(new Set(requests).size).toBe(requests.length);
  });

  test('a failed refresh and a failed date: the renewed content wins', async () => {
    await start();
    await network(false);
    await pull(ScrollView);
    await press('Tomorrow');
    requests = [];
    held = [];
    await network(true);
    const asked = [...requests];
    const renewal = asked.findIndex((url) => url.includes('/context'));
    expect(renewal).toBeGreaterThanOrEqual(0);
    // The renewal is answered first, the sections it replaces last.
    const [renew] = held.splice(renewal, 1);
    const replaced = held;
    held = null;
    await act(async () => renew!());
    await settle();
    await act(async () => replaced.forEach((answerNow) => answerNow()));
    await settle();
    expect(errors()).toBe(0);
    expect(cards()).toBe(asked.length - 1);
    expect(requests).toHaveLength(2 * asked.length - 1);
  });

  // Control Center covers the app while airplane mode is turned off.
  test('the connection returns while the app is covered on iOS', async () => {
    await start();
    await app('inactive');
    await network(false);
    await app('active');
    await press('Tomorrow');
    expect(errors()).toBeGreaterThan(1);
    await app('inactive');
    await network(true);
    await app('active');
    expect(errors()).toBe(0);
    expect(cards()).toBeGreaterThan(1);
  });

  test('requests that hang are sent again after a change of network in Control Center', async () => {
    await start();
    held = [];
    await press('Tomorrow');
    expect(cards()).toBe(0);
    await app('inactive');
    await network(false);
    await network(true);
    // The first connection is gone: what was asked over it is never answered.
    held = null;
    await app('active');
    expect(cards()).toBeGreaterThan(1);
  });

  test('a refresh that fails after the reconnect keeps its button', async () => {
    await openList();
    await network(false);
    held = [];
    await pull();
    await network(true);
    online = false;
    await release();
    expect(screen.getByRole('button', { name: 'Retry refresh' })).toBeTruthy();
    expect(rows()).toHaveLength(6);
    online = true;
    await press('Retry refresh');
    expect(errors()).toBe(0);
    await network(false);
    await pull();
    expect(screen.getByRole('button', { name: 'Retry refresh' })).toBeTruthy();
  });

  test('the list has its own message when only the browsing context is renewed', async () => {
    await openList();
    await network(false);
    await pull();
    answers = [['/v1/search', 503, {}]];
    await network(true);
    expect(screen.queryByRole('button', { name: 'Retry refresh' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(rows()).toHaveLength(6);
  });
});

describe('leaving the app and coming back', () => {
  test('an app that was only covered asks for nothing', async () => {
    await openList();
    requests = [];
    for (let time = 0; time < 3; time++) {
      await app('inactive');
      await app('active');
    }
    expect(requests).toEqual([]);
  });

  test('an app that was started in the background renews when it is opened', async () => {
    AppState.currentState = 'background';
    await start();
    requests = [];
    await app('active');
    expect(requests[0]).toContain('/v1/discovery/context');
  });

  test.each<[string, AppStateStatus[]]>([
    ['iOS', ['inactive', 'background', 'active']],
    [
      'iOS, inactive on the way back',
      ['inactive', 'background', 'inactive', 'active'],
    ],
    ['Android', ['background', 'active']],
  ])(
    'a return from the background renews everything once: %s',
    async (_, states) => {
      await openList();
      requests = [];
      for (const state of states) await app(state);
      expect(requests[0]).toContain('/v1/discovery/context');
      expect(requests.length).toBeGreaterThan(2);
      expect(new Set(requests).size).toBe(requests.length);
      requests = [];
      await app('inactive');
      await app('active');
      expect(requests).toEqual([]);
    },
  );
});
