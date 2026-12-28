import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import EventsRoute from '../app/(tabs)/(discover)/events';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { getDiscoveryEvents } from '../data/discovery-catalog';
import { getSearchEvents } from '../data/search-catalog';
import { answerCatalog, appears, has, press, renderApp } from './app-harness';
import { searchPage } from './discovery-fixtures';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');

beforeEach(async () => {
  answerCatalog();
  jest
    .mocked(getSearchEvents)
    .mockImplementation(async (scope) => searchPage(scope, ['List event']));
  await renderApp({
    routes: {
      '(tabs)/(discover)/events': EventsRoute,
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': () => <Text>Saved tab</Text>,
      event: () => <Text>Event details</Text>,
    },
  });
  await appears('A little closer to what’s on.');
});
async function openList(scope: Record<string, string>) {
  act(() =>
    router.push({
      pathname: '/events',
      params: { areaId: 'coacalco', context: 'token-coacalco', ...scope },
    }),
  );
  await appears('List event');
}
async function openDetailsAndTabs() {
  await press('Open List event');
  await appears('Event details');
  act(() => router.back());
  act(() => router.navigate('/search'));
  await waitFor(() =>
    expect(!!screen.queryByLabelText('Search events')).toBe(true),
  );
  expect(has('Filters')).toBe(true);
  act(() => router.navigate('/saved'));
  await appears('Saved tab');
  // The tab bar restores the tab as it was left; a route to "/" would not.
  fireEvent.press(screen.getByText('Discover'));
  await appears('1 event');
}

test('list filters survive details and tabs, and never reach Discover or Search', async () => {
  await openList({ date: 'today' });
  await press('Filters (1)');
  await press('Price: Free');
  await press('Apply filters');
  await appears('List event');
  await openDetailsAndTabs();
  expect(has('Filters (2)')).toBe(true);
  expect(has('Remove filter: Free')).toBe(true);
  expect(has('Remove filter: Today')).toBe(true);
  expect(getSearchEvents).toHaveBeenCalledTimes(2);

  await press('Back to Discover');
  await appears('A little closer to what’s on.');
  // Discover keeps its own date and never asks for the list's price.
  expect(
    jest
      .mocked(getDiscoveryEvents)
      .mock.calls.every(
        ([scope]) => scope.date === 'default' && !('price' in scope),
      ),
  ).toBe(true);
  // Leaving the list discards its filters.
  await openList({ date: 'today' });
  expect(has('Filters (1)')).toBe(true);
});
test('a category list and a collection list keep their own filters', async () => {
  await openList({ category: 'art', date: 'default' });
  await press('Filters');
  await press('Price: Paid');
  await press('Apply filters');
  await appears('List event');
  await press('Back to Discover');
  await openList({ collection: 'free', date: 'weekend' });
  expect(jest.mocked(getSearchEvents).mock.calls.at(-1)![0].search).toEqual({
    date: 'weekend',
    category: [],
    price: 'free',
    time: 'any',
  });
  await press('Remove filter: This Weekend');
  await appears('List event');
  await openDetailsAndTabs();
  // The date that Discover chose stays removed.
  expect(has('Filters')).toBe(true);
});
