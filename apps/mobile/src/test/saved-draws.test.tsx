import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import type { ComponentProps } from 'react';
import EventsRoute from '../app/(tabs)/(discover)/events';
import { SearchExperience } from '../bootstrap/SearchExperience';
import { getDiscoveryEvents } from '../data/discovery-catalog';
import { createSavedStore, type SavedStore } from '../data/saved-store';
import { getSearchEvents } from '../data/search-catalog';
import type { EventCard } from '../ui/EventCard';
import { answerCatalog, appears, renderApp } from './app-harness';
import { page, pagedSearch } from './discovery-fixtures';
import { savedStore } from './stores';
jest.mock('../data/catalog');
jest.mock('../data/discovery-catalog');
jest.mock('../data/search-catalog');

const mockDrawn: string[] = [];
jest.mock('../ui/EventCard', () => {
  const real = jest.requireActual('../ui/EventCard');
  return {
    EventCard(props: ComponentProps<typeof EventCard>) {
      mockDrawn.push(props.event.id);
      return real.EventCard(props);
    },
  };
});

/** Discover with one event in each section; `event-1` is also in the lists. */
async function openDiscover(saved: SavedStore) {
  answerCatalog();
  jest
    .mocked(getDiscoveryEvents)
    .mockImplementation(async (scope) =>
      page(scope, scope.collection ?? 'event-1'),
    );
  jest.mocked(getSearchEvents).mockImplementation(pagedSearch(6));
  await renderApp({
    routes: {
      '(tabs)/(discover)/events': EventsRoute,
      '(tabs)/search': SearchExperience,
    },
    stores: { saved },
  });
  await appears('event-1');
  await appears('music');
}
async function openWithSaving() {
  const saved = savedStore();
  await saved.hydrate();
  await openDiscover(saved);
}
/** How many buttons have this label, also on the screens behind. */
const buttons = (label: string) =>
  screen.queryAllByLabelText(label, { includeHiddenElements: true }).length;
async function drawnBy(action: () => unknown) {
  mockDrawn.length = 0;
  await act(async () => {
    await action();
  });
  return [...mockDrawn];
}
const save = (id: string) =>
  drawnBy(() =>
    fireEvent.press(screen.getByRole('button', { name: `Save ${id}` })),
  );

test('saving on Discover draws only the card of that event', async () => {
  await openWithSaving();
  expect(await save('music')).toEqual(['music']);
  expect(buttons('Remove music from Saved')).toBe(1);
  expect(
    await drawnBy(() =>
      fireEvent.press(
        screen.getByRole('button', { name: 'Remove music from Saved' }),
      ),
    ),
  ).toEqual(['music']);
});

test('saving in a list draws that event there and on Discover behind it', async () => {
  await openWithSaving();
  act(() =>
    router.push({
      pathname: '/events',
      params: {
        areaId: 'coacalco',
        context: 'token-coacalco',
        date: 'default',
      },
    }),
  );
  await appears('event-6');
  expect(await save('event-2')).toEqual(['event-2']);
  expect(await save('event-1')).toEqual(['event-1', 'event-1']);
  expect(buttons('Remove event-1 from Saved')).toBe(2);
});

test('saving in Search draws only the cards of that event', async () => {
  await openWithSaving();
  act(() => router.navigate('/search'));
  await waitFor(() => screen.getByLabelText('Search events'));
  const field = screen.getByLabelText('Search events');
  fireEvent(field, 'focus');
  fireEvent.changeText(field, 'jazz');
  fireEvent(field, 'submitEditing', { nativeEvent: { text: 'jazz' } });
  await appears('event-6');
  expect(await save('event-2')).toEqual(['event-2']);
  expect(await save('event-1')).toEqual(['event-1', 'event-1']);
  expect(buttons('Remove event-1 from Saved')).toBe(2);
});

test('loading, a failure to load and the connection still reach every card', async () => {
  const read = jest.fn(async () => [] as { id: string; snapshot: string }[]);
  read.mockRejectedValueOnce(new Error('closed'));
  const saved = createSavedStore({
    initialize: async () => {},
    read,
    write: async () => {},
  });
  await openDiscover(saved);
  const cards = ['event-1', 'today', 'weekend', 'free', 'music'];
  const shown = (text: string) => screen.queryAllByText(text).length;
  expect(shown('Loading saved state…')).toBe(cards.length);
  await act(() => saved.hydrate());
  expect(shown('Saving is not available')).toBe(cards.length);
  await act(() => saved.hydrate());
  expect(shown('♡ Save event')).toBe(cards.length);
  const drawn = await drawnBy(() => onlineManager.setOnline(false));
  expect(new Set(drawn)).toEqual(new Set(cards));
  await act(async () => onlineManager.setOnline(true));
});
