import { act, fireEvent, render } from '@testing-library/react-native';
import { createInterests } from '../../data/interests';
import { InterestsContext } from '../../data/interests-context';
import { InterestsScreen } from './InterestsScreen';

async function open({
  stored = null as string | null,
  read = async () => stored,
  write = jest.fn(async () => {}),
  done = jest.fn(),
} = {}) {
  const store = createInterests({ initialize: async () => {}, read, write });
  await store.hydrate();
  const view = render(
    <InterestsContext.Provider value={store}>
      <InterestsScreen onDone={done} />
    </InterestsContext.Provider>,
  );
  const box = (name: string) => view.getByRole('checkbox', { name });
  return { view, store, write, done, box };
}

test('any number of interests can be chosen, shown by state and a check mark', async () => {
  const { view, store, write, done, box } = await open({
    stored: '["music"]',
  });
  expect(view.getByRole('header', { name: 'What are you into?' })).toBeTruthy();
  expect(view.getByText(/still see everything else/)).toBeTruthy();
  expect(view.getAllByRole('checkbox')).toHaveLength(4);
  expect(box('Music').props.accessibilityState).toEqual({ checked: true });
  expect(box('Art').props.accessibilityState).toEqual({ checked: false });
  expect(view.getAllByText('✓', { includeHiddenElements: true })).toHaveLength(
    1,
  );
  await act(async () => {
    fireEvent.press(box('Art'));
    await store.settled();
  });
  expect(write).toHaveBeenLastCalledWith('interests', '["music","art"]');
  expect(box('Art').props.accessibilityState).toEqual({ checked: true });
  expect(view.getAllByText('✓', { includeHiddenElements: true })).toHaveLength(
    2,
  );
  await act(async () => {
    fireEvent.press(box('Art'));
    fireEvent.press(box('Music'));
    await store.settled();
  });
  expect(write).toHaveBeenLastCalledWith('interests', '[]');
  expect(view.queryByText('✓', { includeHiddenElements: true })).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Done' }));
  expect(done).toHaveBeenCalled();
});
test('a failed save is shown with a retry that saves', async () => {
  const write = jest.fn(async () => {});
  write.mockRejectedValueOnce(new Error('disk full'));
  const { view, store, box } = await open({ write });
  await act(async () => {
    fireEvent.press(box('Art'));
    await store.settled();
  });
  expect(view.getByText(/could not be saved/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(view.getByRole('button', { name: 'Retry saving' }));
    await store.settled();
  });
  expect(view.queryByText(/could not be saved/)).toBeNull();
  expect(write).toHaveBeenCalledTimes(2);
});
test('a failed load is shown with a retry that loads', async () => {
  const read = jest
    .fn<Promise<string | null>, []>()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue('["market"]');
  const { view, box } = await open({ read });
  expect(view.getByText(/could not be restored/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(view.getByRole('button', { name: 'Retry loading' }));
  });
  expect(view.queryByText(/could not be restored/)).toBeNull();
  expect(box('Market').props.accessibilityState).toEqual({ checked: true });
});
