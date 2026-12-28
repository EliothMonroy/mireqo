import { createPreferenceList } from './preference-list';

test.each([
  [null, []],
  ['{broken', []],
  ['null', []],
  ['{"a":1}', []],
  ['"dark"', []],
  ['["dark",7]', ['dark', 7]],
])('stored %p is read as %p, without an error', async (value, items) => {
  const store = createPreferenceList<unknown>(
    {
      initialize: async () => {},
      read: async () => value,
      write: async () => {},
    },
    { key: 'any', parse: (stored) => stored, saveError: '', restoreError: 'x' },
  );
  await store.hydrate();
  expect(store.getSnapshot()).toEqual({ items, hydrating: false, error: null });
});
