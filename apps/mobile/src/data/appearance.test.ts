import { Appearance } from 'react-native';
import { memory } from '../test/stores';
import { createAppearance, parseAppearance } from './appearance';

let apply: jest.SpyInstance;
beforeEach(() => {
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});
afterEach(() => apply.mockRestore());

test('missing or unknown stored values follow the phone without a call', async () => {
  for (const value of [[], ['blue'], [7]])
    expect(parseAppearance(value)).toEqual([]);
  for (const value of ['[]', '["blue"]', '["system"]']) {
    const store = createAppearance(memory({ appearance: value }));
    await store.hydrate();
    expect(store.choice()).toBe('system');
  }
  expect(apply).not.toHaveBeenCalled();
});
test('each choice is applied at once, kept after a restart and undone by system', async () => {
  const storage = memory();
  const store = createAppearance(storage);
  await store.hydrate();
  store.choose('dark');
  expect(apply).toHaveBeenLastCalledWith('dark');
  store.choose('light');
  expect(apply).toHaveBeenLastCalledWith('light');
  await store.settled();
  apply.mockClear();
  const restarted = createAppearance(storage);
  await restarted.hydrate();
  expect(restarted.choice()).toBe('light');
  expect(apply.mock.calls).toEqual([['light']]);
  restarted.choose('system');
  expect(apply).toHaveBeenLastCalledWith('unspecified');
  await restarted.settled();
  expect(storage.values.get('appearance')).toBe('["system"]');
});
test('the stored choice is already applied when others hear it has loaded', async () => {
  const store = createAppearance(memory({ appearance: '["dark"]' }));
  const seen: number[] = [];
  store.subscribe(() => {
    if (!store.getSnapshot().hydrating) seen.push(apply.mock.calls.length);
  });
  await store.hydrate();
  expect(seen).toEqual([1]);
});
test('choices made while loading, or while loads keep failing, are kept', async () => {
  const storage = memory({ appearance: '["dark"]' });
  storage.initialize.mockRejectedValueOnce(new Error('unavailable'));
  storage.read.mockRejectedValueOnce(new Error('unavailable'));
  const store = createAppearance(storage);
  const first = store.hydrate();
  store.choose('light');
  await first;
  store.retry(); // initialize succeeds, read fails
  await store.hydrate();
  expect(store.getSnapshot().error).toMatch(/could not be restored/);
  store.choose('system');
  expect(storage.write).not.toHaveBeenCalled();
  store.retry();
  await store.hydrate();
  await store.settled();
  expect(store.choice()).toBe('system');
  expect(apply.mock.calls.flat()).toEqual(['light', 'unspecified']);
  expect([...storage.values]).toEqual([['appearance', '["system"]']]);
});
