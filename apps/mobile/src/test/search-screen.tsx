import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { getDiscoveryContext } from '../data/discovery-catalog';
import { createRecentSearches } from '../data/recent-searches';
import { RecentSearchesContext } from '../data/recent-searches-context';
import { SavedContext } from '../data/saved-context';
import { getSearchEvents } from '../data/search-catalog';
import { SearchScreen } from '../features/search/SearchScreen';
import { discoverySession, type ReadySession } from './discovery-fixtures';
import { memory, savedStore, testClient } from './stores';

export const session = (over: Partial<ReadySession> = {}) =>
  discoverySession({
    refresh: async () => {
      await getDiscoveryContext('coacalco');
    },
    ...over,
  });

/** The Search screen. The test file mocks the two catalog modules itself. */
export async function setup({
  stored = [] as string[],
  saved = savedStore(),
} = {}) {
  const recents = createRecentSearches(
    memory({ 'recent-searches': JSON.stringify(stored) }),
  );
  await Promise.all([recents.hydrate(), saved.hydrate()]);
  const client = testClient({ networkMode: 'always' });
  const element = (data: ReadySession) => (
    <QueryClientProvider client={client}>
      <SavedContext.Provider value={saved}>
        <RecentSearchesContext.Provider value={recents}>
          <SearchScreen data={data} onChangeArea={jest.fn()} />
        </RecentSearchesContext.Provider>
      </SavedContext.Provider>
    </QueryClientProvider>
  );
  const view = render(element(session()));
  const field = () => view.getByLabelText('Search events');
  const shows = (content: string | RegExp) => !!view.queryByText(content);
  return {
    view,
    field,
    shows,
    recents,
    press: (name: string) =>
      fireEvent.press(view.getByRole('button', { name })),
    has: (name: string) => !!view.queryByRole('button', { name }),
    submit(value: string) {
      fireEvent(field(), 'focus');
      fireEvent.changeText(field(), value);
      fireEvent(field(), 'submitEditing', { nativeEvent: { text: value } });
    },
    appears: (content: string | RegExp) =>
      waitFor(() => expect(shows(content)).toBe(true)),
    state: (name: string) =>
      view.getByRole('button', { name }).props.accessibilityState,
    lastRequest: () => jest.mocked(getSearchEvents).mock.calls.at(-1)![0],
    update: (data: ReadySession) => view.rerender(element(data)),
  };
}
