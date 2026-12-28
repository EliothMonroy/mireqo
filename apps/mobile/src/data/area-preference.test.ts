import { createAreaPreference } from './area-preference';
import { memory } from '../test/stores';
test('hydrates before a choice and restores the persisted area', async () => {
  const disk = memory({ 'selected-area': 'tultitlan' });
  const store = createAreaPreference(disk);
  expect(store.getSnapshot().hydrating).toBe(true);
  await store.hydrate();
  expect(store.getSnapshot()).toEqual({
    items: ['tultitlan'],
    hydrating: false,
    error: null,
  });
  expect(disk.write).not.toHaveBeenCalled();
});
test('the last of several choices survives a restart, as plain text', async () => {
  const disk = memory();
  const store = createAreaPreference(disk);
  await store.hydrate();
  store.select('coacalco');
  store.select('tultitlan');
  store.select('mexico-city');
  expect(store.getSnapshot().items).toEqual(['mexico-city']);
  await store.settled();
  const restarted = createAreaPreference(disk);
  await restarted.hydrate();
  expect(restarted.getSnapshot().items).toEqual(['mexico-city']);
  // Phones already hold it like that.
  expect(disk.values.get('selected-area')).toBe('mexico-city');
});
test('failed migration blocks writes, surfaces error and retries hydration', async () => {
  const disk = memory({ 'selected-area': 'coacalco' });
  disk.initialize.mockRejectedValueOnce(new Error('locked'));
  const store = createAreaPreference(disk);
  await store.hydrate();
  store.select('mexico-city');
  expect(disk.write).not.toHaveBeenCalled();
  expect(store.getSnapshot().error).toMatch('could not be restored');
  await store.hydrate();
  expect(store.getSnapshot().items).toEqual(['coacalco']);
  expect(store.getSnapshot().error).toBeNull();
});
