import { createRecentSearches, parseRecentSearches } from './recent-searches';

test('oversized and invalid stored items are dropped, keeping newest first', () => {
  const stored = [
    'x'.repeat(81),
    '  ',
    'a',
    { q: 'jazz' },
    ...Array.from({ length: 5000 }, (_, index) => `search ${index}`),
  ];
  expect(parseRecentSearches(JSON.stringify(stored))).toEqual(
    Array.from({ length: 8 }, (_, index) => `search ${index}`),
  );
});

test('changes made while history is loading are replayed, and writes stay ordered', async () => {
  let release = (_value: string) => {};
  const written: string[] = [];
  const store = createRecentSearches({
    initialize: async () => {},
    read: () =>
      new Promise<string>((resolve) => {
        release = resolve;
      }),
    write: async (_key, value) => {
      written.push(value);
    },
  });
  const hydration = store.hydrate();
  await Promise.resolve();
  store.add('jazz');
  store.remove('market');
  release('["market","art show"]');
  await hydration;
  store.add('cumbia');
  await store.settled();
  expect(store.getSnapshot().items).toEqual(['cumbia', 'jazz', 'art show']);
  expect(written.at(-1)).toBe('["cumbia","jazz","art show"]');
});
