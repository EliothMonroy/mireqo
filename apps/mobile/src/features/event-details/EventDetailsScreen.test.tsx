import { act, render, waitFor, fireEvent } from '@testing-library/react-native';
import { Profiler } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { EventDetailsScreen } from './EventDetailsScreen';
import { SavedContext } from '../../data/saved-context';
import type { SavedStorage } from '../../data/saved-store';
import { formatMoment } from '../../domain/event-format';
import type { EventSnapshot } from '../../domain/saved-event';
import { detailsOf, exactAt, savedEvent } from '../../test/discovery-fixtures';
import { savedStore, testClient } from '../../test/stores';
const snapshot = savedEvent();
const withDetails = (
  details: Parameters<typeof detailsOf>[1],
  refreshedAt = '2026-09-18T12:00:00.000Z',
): EventSnapshot => ({
  ...snapshot,
  details: detailsOf(snapshot, details).details,
  refreshedAt,
});
const fetchMock = jest.fn();
globalThis.fetch = fetchMock;
async function open({
  saved = [],
  cached,
  updatedAt,
  id = 'one',
  write,
  onBack = () => {},
  onRender = () => {},
}: {
  saved?: EventSnapshot[];
  cached?: EventSnapshot;
  updatedAt?: number;
  id?: string;
  write?: SavedStorage['write'];
  onBack?: () => void;
  onRender?: () => void;
}) {
  const store = savedStore(saved, write);
  await store.hydrate();
  const client = testClient();
  if (cached) client.setQueryData(['event-details', id], cached, { updatedAt });
  const view = render(
    <QueryClientProvider client={client}>
      <SavedContext.Provider value={store}>
        <Profiler id="details" onRender={onRender}>
          <EventDetailsScreen id={id} onBack={onBack} />
        </Profiler>
      </SavedContext.Provider>
    </QueryClientProvider>,
  );
  return { store, view };
}
afterEach(() => {
  jest.useRealTimers();
});
test('offline saved summary remains usable, and save failure does not erase it', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  const { store, view } = await open({
    saved: [snapshot],
    write: () => Promise.reject(new Error('full')),
  });
  await waitFor(() =>
    expect(view.getByText(/Could not refresh event details/)).toBeTruthy(),
  );
  expect(view.getByText(/Last-known summary only. Summary from /)).toBeTruthy();
  expect(view.queryByText('Open demo page')).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Remove one from Saved' }));
  await act(() => store.settled());
  expect(
    view.getByRole('button', { name: 'Remove one from Saved' }),
  ).toBeTruthy();
  expect(view.getByText(/could not be stored/)).toBeTruthy();
});
test('unknown unsaved event has distinct recovery and initial structured loading', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 404 });
  const onBack = jest.fn();
  const { view } = await open({ id: 'unknown', onBack });
  expect(
    view.getByRole('progressbar', { name: 'Loading event details' }),
  ).toBeTruthy();
  await waitFor(() =>
    expect(view.getByText(/no longer available in the catalog/)).toBeTruthy(),
  );
  fireEvent.press(view.getByRole('button', { name: 'Back' }));
  expect(onBack).toHaveBeenCalled();
});

const cached = withDetails({ description: 'Old cached content' });
const latest = withDetails(
  { description: 'Newer saved content' },
  '2026-09-18T12:00:20.000Z',
);
test('reopening details uses the newer Saved snapshot over a still-fresh older query cache', async () => {
  const { view } = await open({ saved: [latest], cached });
  expect(view.getByText('Newer saved content')).toBeTruthy();
  expect(view.queryByText('Old cached content')).toBeNull();
});
test.each([
  [404, /Current details are unavailable/],
  [503, /Could not refresh event details/],
])(
  'failed refresh (%i) retains newer Saved content and its truthful freshness',
  async (status, message) => {
    fetchMock.mockResolvedValue({ ok: false, status });
    const { store, view } = await open({
      saved: [latest],
      cached,
      updatedAt: Date.now() - 61_000,
    });
    await waitFor(() => expect(view.getByText(message)).toBeTruthy());
    expect(view.getByText('Newer saved content')).toBeTruthy();
    expect(view.queryByText('Old cached content')).toBeNull();
    expect(view.getByText(/Last-known details/).props.children).toContain(
      formatMoment(latest.refreshedAt!),
    );
    expect(store.getSnapshot().entries.one).toEqual(latest);
  },
);

test('a short description is shown whole, also with many lines', async () => {
  const description =
    'Line one\nLine two\nLine three\nLine four\nLine five\nLine six';
  const { view } = await open({ cached: withDetails({ description }) });
  expect(view.getByText(description).props.numberOfLines).toBeUndefined();
  expect(view.queryByRole('button', { name: 'Show more' })).toBeNull();
});
test('a long description expands and collapses', async () => {
  const description =
    'A detailed description with enough useful event information. '.repeat(6);
  const { view } = await open({ cached: withDetails({ description }) });
  const lines = () => view.getByText(description).props.numberOfLines;
  expect(lines()).toBe(5);
  fireEvent.press(view.getByRole('button', { name: 'Show more' }));
  expect(lines()).toBeUndefined();
  fireEvent.press(view.getByRole('button', { name: 'Show less' }));
  expect(lines()).toBe(5);
  expect(view.getByRole('button', { name: 'Show more' })).toBeTruthy();
});
test('an open event is marked as ended when it ends, without rendering each second', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  const now = Date.parse('2026-12-29T18:00:00Z');
  jest.useFakeTimers({ now });
  const later = (ms: number) => new Date(now + ms).toISOString();
  const commits = jest.fn();
  const { view } = await open({
    saved: [
      {
        ...withDetails({ endsAt: later(60_000) }, later(-60_000)),
        event: { ...snapshot.event, schedule: exactAt(now - 3_600_000) },
      },
    ],
    onRender: commits,
  });
  await act(() => jest.advanceTimersByTimeAsync(5000));
  commits.mockClear();
  act(() => jest.advanceTimersByTime(54_000));
  expect(commits).not.toHaveBeenCalled();
  expect(view.queryByText(/^Ended/)).toBeNull();
  act(() => jest.advanceTimersByTime(1000));
  expect(view.getByText(/^Ended/)).toBeTruthy();
});
