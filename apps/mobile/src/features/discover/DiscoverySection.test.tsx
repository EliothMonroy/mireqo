import { SavedContext } from '../../data/saved-context';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { DiscoverySection } from './DiscoverySection';
import { CatalogError } from '../../data/catalog';
import {
  getDiscoveryEvents,
  type DiscoveryScope,
} from '../../data/discovery-catalog';
import { page } from '../../test/discovery-fixtures';
import { savedStore, testClient } from '../../test/stores';
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../data/discovery-catalog');
const scope: DiscoveryScope = {
  areaId: 'coacalco',
  context: 'generation',
  date: 'today',
};
test('partial failure keeps successful section visible with scoped retry; empty success is omitted', async () => {
  jest.mocked(getDiscoveryEvents).mockImplementation(async (s) => {
    if (s.collection === 'music')
      throw new CatalogError('UNAVAILABLE', 'Music temporarily unavailable');
    return page(s, 'Free concert', 'more');
  });
  const open = jest.fn();
  const view = render(
    <QueryClientProvider client={testClient()}>
      <SavedContext.Provider value={savedStore()}>
        {(['free', 'music'] as const).map((collection) => (
          <DiscoverySection
            key={collection}
            scope={{ ...scope, collection }}
            title={collection === 'free' ? 'Free Events' : 'Music'}
            onOpen={open}
            onRestart={jest.fn()}
          />
        ))}
      </SavedContext.Provider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(view.getByText('Free concert')).toBeTruthy());
  expect(view.getByText('Music temporarily unavailable')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'See all free events' }));
  expect(open).toHaveBeenCalledWith({ ...scope, collection: 'free' });
  jest.mocked(getDiscoveryEvents).mockImplementation(async (s) => ({
    ...page(s),
    items: [],
    nextCursor: null,
  }));
  fireEvent.press(view.getByRole('button', { name: 'Retry music' }));
  // Compare a boolean: a failed toBeNull() prints the whole element tree on every
  // retry, which can use up the wait on a slow machine.
  await waitFor(() => expect(view.queryByText('Music') === null).toBe(true));
  expect(view.getByText('Free concert')).toBeTruthy();
});
test('pending preview uses event placeholders that are replaced by loaded cards', async () => {
  let finish!: (result: ReturnType<typeof page>) => void;
  jest.mocked(getDiscoveryEvents).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = render(
    <QueryClientProvider client={testClient()}>
      <SavedContext.Provider value={savedStore()}>
        <DiscoverySection
          scope={scope}
          title="Free Events"
          onOpen={jest.fn()}
          onRestart={jest.fn()}
        />
      </SavedContext.Provider>
    </QueryClientProvider>,
  );
  expect(
    view.getByRole('progressbar', { name: 'Loading free events' }),
  ).toBeTruthy();
  expect(
    view.getAllByTestId('event-card-placeholder', {
      includeHiddenElements: true,
    }),
  ).toHaveLength(2);
  finish(page(scope, 'Loaded event'));
  await waitFor(() => expect(view.getByText('Loaded event')).toBeTruthy());
  expect(
    view.queryByTestId('event-card-placeholder', {
      includeHiddenElements: true,
    }),
  ).toBeNull();
  expect(view.queryByRole('progressbar')).toBeNull();
});
