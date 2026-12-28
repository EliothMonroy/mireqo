import { act, fireEvent, render } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { RefreshControl } from 'react-native';
import { discoverySession } from '../../test/discovery-fixtures';
import { DiscoverScreen } from './DiscoverScreen';
jest.mock('./DiscoverySection', () => ({
  DiscoverySection: ({ title }: { title: string }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text>{title}</Text>;
  },
}));
function show(props: Partial<ComponentProps<typeof DiscoverScreen>> = {}) {
  return render(
    <DiscoverScreen
      data={discoverySession()}
      interests={[]}
      onChooseInterests={jest.fn()}
      onChangeArea={jest.fn()}
      onOpen={jest.fn()}
      {...props}
    />,
  );
}
test('default includes temporal collections and category route inherits full date/area/generation', () => {
  const onOpen = jest.fn();
  const view = show({ onOpen });
  expect(view.getByText('Happening Today')).toBeTruthy();
  expect(view.getByText('Demo events')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Browse Art' }));
  expect(onOpen).toHaveBeenCalledWith({
    areaId: 'coacalco',
    date: 'default',
    context: 'generation',
    category: 'art',
  });
});
test('active date hides temporal collections, keeps general results and resets without changing area', () => {
  const data = discoverySession({ date: 'today' });
  const onChangeArea = jest.fn();
  const view = show({ data, onChangeArea });
  expect(view.queryByText('Happening Today')).toBeNull();
  expect(view.getAllByText('This Weekend')).toHaveLength(1); // date chip only
  expect(view.getByText('All events')).toBeTruthy();
  expect(view.getByText('Free Events')).toBeTruthy();
  expect(
    view.getByRole('button', { name: 'Date: Today' }).props.accessibilityState
      .selected,
  ).toBe(true);
  fireEvent.press(view.getByRole('button', { name: 'Reset date to upcoming' }));
  expect(data.setDate).toHaveBeenCalledWith('default');
  expect(onChangeArea).not.toHaveBeenCalled();
});
test('context outage is recoverable and not mislabeled offline', () => {
  const data = discoverySession({
    context: undefined,
    contextError: 'Catalog unavailable',
  });
  const view = show({ data });
  expect(view.getByText('Catalog unavailable')).toBeTruthy();
  expect(view.queryByText(/You’re offline/)).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Try again' }));
  expect(data.refresh).toHaveBeenCalled();
});
test('initial context loading preserves event-card structure and announces one busy region', () => {
  const view = show({
    data: discoverySession({ context: undefined, contextLoading: true }),
  });
  expect(
    view.getByRole('progressbar', { name: 'Preparing discovery' }).props
      .accessibilityState.busy,
  ).toBe(true);
  expect(
    view.getAllByTestId('event-card-placeholder', {
      includeHiddenElements: true,
    }),
  ).toHaveLength(2);
  expect(
    view.getAllByTestId('event-image-placeholder', {
      includeHiddenElements: true,
    }),
  ).toHaveLength(2);
  expect(
    view.getAllByTestId('event-title-placeholder', {
      includeHiddenElements: true,
    }),
  ).toHaveLength(2);
  expect(
    view.getAllByTestId('event-metadata-placeholder', {
      includeHiddenElements: true,
    }),
  ).toHaveLength(2);
});
test('the spinner shows for a pull only, until the refresh succeeds or fails', async () => {
  let finish!: () => void;
  let fail!: (error: Error) => void;
  const refresh = jest.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        finish = resolve;
        fail = reject;
      }),
  );
  const view = show({ data: discoverySession({ refresh }) });
  const control = () => view.UNSAFE_getByType(RefreshControl).props;
  expect(control().refreshing).toBe(false);
  for (const end of [() => finish(), () => fail(new Error('Catalog down'))]) {
    act(() => control().onRefresh());
    expect(control().refreshing).toBe(true);
    await act(async () => end());
    expect(control().refreshing).toBe(false);
  }
});

test('a problem with Saved is said once, with its retry', () => {
  const onPress = jest.fn();
  const view = show({
    savedProblem: { message: 'Not stored', label: 'Retry saving', onPress },
  });
  expect(view.getByText('Not stored')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Retry saving' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
