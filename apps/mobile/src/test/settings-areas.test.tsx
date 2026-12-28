import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import SettingsRoute from '../app/(tabs)/settings';
import InterestsRoute from '../app/interests';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { getDiscoveryEvents } from '../data/discovery-catalog';
import { getSearchEvents } from '../data/search-catalog';
import {
  answerCatalog,
  appears,
  check,
  has,
  press,
  renderApp,
} from './app-harness';
import { savedEvent, searchPage } from './discovery-fixtures';
import { savedStore } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');

test('changes made in Settings reach Discover and Search that are already open', async () => {
  answerCatalog();
  jest
    .mocked(getSearchEvents)
    .mockImplementation(async (scope) =>
      searchPage(scope, [
        `${scope.areaId} ${scope.search.category?.join() || 'result'}`,
      ]),
    );
  const saved = savedStore([savedEvent()]);
  await saved.hydrate();
  await renderApp({
    routes: {
      '(tabs)/search': SearchExperience,
      '(tabs)/settings': SettingsRoute,
      interests: InterestsRoute,
    },
    stores: { saved },
  });
  const go = (path: '/' | '/search' | '/settings') =>
    act(async () => router.navigate(path));
  const field = () => screen.getByLabelText('Search events');

  await appears('A little closer to what’s on.');
  await press('Date: Today');
  await go('/search');
  fireEvent(field(), 'focus');
  fireEvent.changeText(field(), 'jazz');
  fireEvent(field(), 'submitEditing', { nativeEvent: { text: 'jazz' } });
  await appears('coacalco result');

  await go('/settings');
  // Choosing the same area again only closes the selector.
  await press('Location, coacalco');
  await press('Choose coacalco, Estado de México');
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeNull();
  await press('Location, coacalco');
  await press('Choose tultitlan, Estado de México');
  expect(screen.queryByText('WHERE SHALL WE GO?')).toBeNull();
  expect(has('Location, tultitlan')).toBe(true);
  await press('Interests, None chosen');
  await check('Art');
  await press('Done');
  expect(has('Interests, Art')).toBe(true);

  await go('/search');
  await appears('tultitlan result');
  expect(field().props.value).toBe('jazz');
  await go('/');
  await appears('tultitlan art');
  expect(has('Change area, currently tultitlan')).toBe(true);
  expect(jest.mocked(getDiscoveryEvents).mock.calls.at(-1)![0]).toMatchObject({
    areaId: 'tultitlan',
    date: 'today',
  });
  expect(Object.keys(saved.getSnapshot().entries)).toEqual(['one']);
});
