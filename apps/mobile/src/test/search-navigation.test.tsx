import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { getDiscoveryEvents } from '../data/discovery-catalog';
import { getSearchEvents } from '../data/search-catalog';
import { answerCatalog, appears, has, press, renderApp } from './app-harness';
import { searchPage } from './discovery-fixtures';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');

test('Search keeps its state across details and tabs, apart from Discover but sharing the area', async () => {
  answerCatalog();
  jest
    .mocked(getSearchEvents)
    .mockImplementation(async (scope) =>
      searchPage(scope, [`${scope.areaId} result`]),
    );
  await renderApp({
    routes: {
      '(tabs)/search': SearchExperience,
      '(tabs)/saved': () => <Text>Saved tab</Text>,
      event: () => <Text>Event details</Text>,
    },
    initialUrl: '/search',
  });
  const field = () => screen.getByLabelText('Search events');
  const searches = () => jest.mocked(getSearchEvents).mock.calls;

  await waitFor(() =>
    expect(!!screen.queryByLabelText('Search events')).toBe(true),
  );
  fireEvent(field(), 'focus');
  fireEvent.changeText(field(), 'jazz');
  fireEvent(field(), 'submitEditing', { nativeEvent: { text: 'jazz' } });
  await appears('coacalco result');
  await press('Filters');
  await press('Price: Free');
  await press('Apply filters');
  await appears('coacalco result');
  expect(searches()).toHaveLength(2);

  await press('Open coacalco result');
  await appears('Event details');
  act(() => router.back());
  expect(field().props.value).toBe('jazz');
  expect(has('Filters (1)')).toBe(true);

  act(() => router.navigate('/saved'));
  await appears('Saved tab');
  act(() => router.navigate('/'));
  await appears('A little closer to what’s on.');
  await press('Date: Today');
  await waitFor(() =>
    expect(
      jest
        .mocked(getDiscoveryEvents)
        .mock.calls.some(([scope]) => scope.date === 'today'),
    ).toBe(true),
  );
  expect(
    jest
      .mocked(getDiscoveryEvents)
      .mock.calls.every(([scope]) => !('price' in scope)),
  ).toBe(true);
  await press('Change area, currently coacalco');
  await press('Choose tultitlan, Estado de México');

  act(() => router.navigate('/search'));
  await appears('tultitlan result');
  expect(field().props.value).toBe('jazz');
  expect(searches().at(-1)![0].search).toMatchObject({
    q: 'jazz',
    date: 'any',
    price: 'free',
  });
  expect(searches()).toHaveLength(3);
});
