import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { summarySnapshot, type EventSnapshot } from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
import { useEventCard } from './event-card';
import { SavedContext } from './saved-context';
import { createSavedStore } from './saved-store';

const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
  ctx.area,
  ctx.demo,
);
const id = base.event.id;
const [ten, eleven, noon] = [10, 11, 12].map(
  (hour) => `2026-09-18T${hour}:00:00Z`,
) as [string, string, string];
const on = (day: string, capturedAt: string): EventSnapshot => ({
  ...base,
  capturedAt,
  event: {
    ...base.event,
    venue: 'Old hall',
    schedule: {
      kind: 'exact',
      startsAt: `2026-10-${day}T18:00:00Z`,
      timezone: 'America/Mexico_City',
    },
  },
});
const detailsOn = (day: string, refreshedAt: string): EventSnapshot => ({
  ...on(day, refreshedAt),
  refreshedAt,
  details: {
    endsAt: `2026-10-${day}T20:00:00Z`,
    address: 'Old street 1',
    description: 'Full details',
    externalUrl: null,
  },
});

/** A card of a list, with what the app already knows of its event. */
async function card(
  list: EventSnapshot,
  known: { details?: EventSnapshot; preview?: EventSnapshot },
  // Details that arrive when the card has already been drawn.
  later?: EventSnapshot,
) {
  const rows = new Map<string, EventSnapshot | null>();
  const store = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async (changes) =>
      changes.forEach(({ id, value }) => rows.set(id, value)),
  });
  await store.hydrate();
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  client.setQueryData(['event-details', id], known.details);
  client.setQueryData(['event-preview', id], known.preview);
  const view = renderHook(
    () =>
      useEventCard(list.event, {
        area: list.area,
        demo: list.demo,
        context: { ...ctx.context, asOf: list.capturedAt },
      }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>
          <SavedContext.Provider value={store}>
            {children}
          </SavedContext.Provider>
        </QueryClientProvider>
      ),
    },
  );
  if (later) client.setQueryData(['event-details', id], later);
  view.result.current.preview();
  const preview = client.getQueryData<EventSnapshot>(['event-preview', id]);
  await act(async () => {
    view.result.current.onSave();
    await store.settled();
  });
  view.unmount();
  client.clear();
  return { preview, stored: rows.get(id) };
}

test.each([
  ['details', { details: detailsOn('01', ten) }],
  [
    'details and an earlier preview',
    { details: detailsOn('01', ten), preview: on('01', ten) },
  ],
])(
  'a newer list gives the date over cached %s, for saving and for opening',
  async (_, known) => {
    const list = on('08', eleven);
    const joined = {
      ...list,
      refreshedAt: ten,
      details: { ...known.details.details, endsAt: null },
    };
    const { preview, stored } = await card(list, known);
    expect(stored).toEqual(joined);
    expect(preview).toEqual(joined);
  },
);
test('details that are newer than the list are saved whole', async () => {
  const details = detailsOn('08', noon);
  const { preview, stored } = await card(on('01', eleven), { details });
  expect(stored).toEqual(details);
  expect(preview).toEqual(details);
});
test('a list that is older than the last opened one does not bring its date back', async () => {
  const known = on('08', noon);
  const { preview, stored } = await card(on('01', eleven), { preview: known });
  expect(stored).toEqual(known);
  expect(preview).toEqual(known);
});
test('details that arrive after the card was drawn are used by its next tap', async () => {
  const details = detailsOn('08', noon);
  const { preview, stored } = await card(on('01', eleven), {}, details);
  expect(stored).toEqual(details);
  expect(preview).toEqual(details);
});
