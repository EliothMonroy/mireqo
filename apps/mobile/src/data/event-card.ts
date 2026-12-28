import type { EventSummary, SearchEventsResponse } from '@mireqo/contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  newestEventSnapshot,
  summarySnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
import { useIsOffline } from './discovery-session';
import { useSaved } from './saved-context';

/** The answer an event came with. */
export type EventSource = Pick<
  SearchEventsResponse,
  'area' | 'demo' | 'context'
>;

export function useEventCard(event: EventSummary, source: EventSource) {
  const saved = useSaved();
  const client = useQueryClient();
  const snapshot = summarySnapshot(
    event,
    source.area,
    source.demo,
    // When the list was current. Details refreshed later are newer.
    source.context.asOf,
  );
  // The list can be older or newer than what is already known of its event.
  const newest = () =>
    newestEventSnapshot([
      client.getQueryData<EventSnapshot>(['event-details', event.id]),
      snapshot,
      client.getQueryData<EventSnapshot>(['event-preview', event.id]),
    ]) ?? snapshot;
  return {
    // Call before opening details so they can show this event immediately.
    preview() {
      client.setQueryData(['event-preview', event.id], newest());
    },
    saved: !!saved.entries[event.id],
    saveReady: saved.ready,
    onSave: () => saved.store.toggle(newest()),
    saveFailed: !saved.ready && saved.error !== null,
    offline: useIsOffline(),
  };
}
