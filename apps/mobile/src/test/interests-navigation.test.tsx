import { act, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';
import { screen } from 'expo-router/testing-library';
import EventsRoute from '../app/(tabs)/(discover)/events';
import InterestsRoute from '../app/interests';
import { getDiscoveryContext } from '../data/discovery-catalog';
import { createInterests } from '../data/interests';
import { getSearchEvents } from '../data/search-catalog';
import { answerCatalog, appears, check, press, renderApp } from './app-harness';
import { context } from './discovery-fixtures';
import { memory } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');

beforeEach(answerCatalog);

async function app(
  initialUrl: string,
  read: () => Promise<string | null> = async () => null,
) {
  const interests = createInterests({ ...memory(), read });
  const hydration = interests.hydrate();
  await renderApp({
    routes: {
      '(tabs)/(discover)/events': EventsRoute,
      interests: InterestsRoute,
    },
    initialUrl,
    stores: { interests },
  });
  return { hydration };
}

test('choosing on Discover, returning, seeing all and going back', async () => {
  await app('/');
  await appears('A little closer to what’s on.');
  await press('Choose interests');
  await appears('What are you into?');
  await check('Art');
  await check('Music');
  await press('Done');
  await appears('music,art pick');
  expect(screen.queryByText('What are you into?')).toBeNull();
  await press('See all recommendations');
  await appears('3 events');
  expect(!!screen.queryByRole('header', { name: 'Recommended For You' })).toBe(
    true,
  );
  expect(jest.mocked(getSearchEvents).mock.calls.at(-1)![0].search).toEqual({
    date: 'any',
    category: ['music', 'art'],
    price: 'any',
    time: 'any',
  });
  await press('Back to Discover');
  await appears('A little closer to what’s on.');
  await press('Edit interests: Music, Art');
  await appears('What are you into?');
  await check('Music');
  act(() => router.back());
  await appears('art pick');
  expect(screen.queryByText('music,art pick')).toBeNull();
});
test('nothing is recommended or requested until stored interests have loaded', async () => {
  let release!: (value: string) => void;
  const { hydration } = await app(
    '/',
    () => new Promise<string>((resolve) => (release = resolve)),
  );
  await appears('A little closer to what’s on.');
  // A tap made while loading is kept, but is not yet the whole list.
  await press('Choose interests');
  await appears('What are you into?');
  await check('Art');
  await press('Done');
  await appears('Choose interests');
  expect(getSearchEvents).not.toHaveBeenCalled();
  await act(async () => {
    release('["market"]');
    await hydration;
  });
  await appears('market,art pick');
});
test('Discover says when interests could not be loaded and can retry', async () => {
  const read = jest
    .fn<Promise<string | null>, []>()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue('["art"]');
  await app('/', read);
  await appears(/interests could not be restored/);
  await press('Retry loading');
  await appears('art pick');
  expect(screen.queryByText(/interests could not be restored/)).toBeNull();
});
test('Done falls back to Discover when the screen was opened directly', async () => {
  await app('/interests');
  await appears('What are you into?');
  await press('Done');
  await appears('A little closer to what’s on.');
});
test('a recommendations link with unknown interests is refused', async () => {
  await app(
    '/events?areaId=coacalco&context=token-coacalco&date=default&interests=jazz',
  );
  await appears(
    'This event selection is no longer available. Choose a new selection from Discover.',
  );
  expect(getSearchEvents).not.toHaveBeenCalled();
});
test('returning to the app renews the section and an open list with the interests', async () => {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  const add = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_, listener) => {
      listeners.push(listener);
      return { remove: () => {} };
    });
  await app('/', async () => '["art"]');
  await appears('art pick');
  await press('See all recommendations');
  await appears('3 events');
  jest.mocked(getSearchEvents).mockClear();
  jest
    .mocked(getDiscoveryContext)
    .mockImplementation(async (areaId) => context(areaId, 'renewed'));
  await act(async () => {
    listeners.forEach((listener) => listener('background'));
    listeners.forEach((listener) => listener('active'));
  });
  await waitFor(() =>
    expect(jest.mocked(getSearchEvents).mock.calls.length).toBe(2),
  );
  for (const [scope] of jest.mocked(getSearchEvents).mock.calls) {
    expect(scope.context).toBe('renewed');
    expect(scope.search.category).toEqual(['art']);
  }
  await appears('art pick');
  // Restoring React Native's own mock would leave it without an answer.
  add.mockImplementation(() => ({ remove: () => {} }));
});
