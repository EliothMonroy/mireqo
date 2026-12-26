import { act, render, screen } from '@testing-library/react-native';
import { Appearance, Text } from 'react-native';
import { createAppearance } from '../data/appearance';
import { AppearanceContext } from '../data/appearance-context';
import { AppearanceGate } from './AppearanceGate';

let apply: jest.SpyInstance;
beforeEach(() => {
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});
afterEach(() => apply.mockRestore());

function open(read: () => Promise<string | null>) {
  const store = createAppearance({
    initialize: async () => {},
    read,
    write: async () => {},
  });
  let applied = -1;
  function Screen() {
    if (applied < 0) applied = apply.mock.calls.length;
    return <Text>First screen</Text>;
  }
  const hydration = store.hydrate();
  render(
    <AppearanceContext.Provider value={store}>
      <AppearanceGate>
        <Screen />
      </AppearanceGate>
    </AppearanceContext.Provider>,
  );
  return { store, hydration, appliedAtFirstRender: () => applied };
}

test('nothing renders until the stored appearance is applied', async () => {
  let release!: (value: string) => void;
  const app = open(() => new Promise((resolve) => (release = resolve)));
  await act(async () => {});
  expect(screen.queryByText('First screen')).toBeNull();
  await act(async () => {
    release('["dark"]');
    await app.hydration;
  });
  expect(screen.getByText('First screen')).toBeTruthy();
  expect(app.appliedAtFirstRender()).toBe(1);
});
test('a failed read opens the app, and a retry applies without closing it', async () => {
  let release!: (value: string) => void;
  const app = open(
    jest
      .fn<Promise<string | null>, []>()
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockImplementation(() => new Promise((resolve) => (release = resolve))),
  );
  await act(() => app.hydration);
  expect(screen.getByText('First screen')).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await act(async () => app.store.retry());
  expect(app.store.getSnapshot().hydrating).toBe(true);
  expect(screen.getByText('First screen')).toBeTruthy();
  await act(async () => {
    release('["light"]');
    await app.store.hydrate();
  });
  expect(apply.mock.calls).toEqual([['light']]);
});
