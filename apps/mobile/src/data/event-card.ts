import type { Area, EventSummary, EventsResponse } from '@mireqo/contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  newestEventSnapshot,
  summarySnapshot,
  type EventSnapshot,
} from '../domain/saved-event';
import { useIsOffline } from './discovery-session';
import { useSaved } from './saved-context';

// Saved state and detail preview for an event shown in a catalog list.
export function useEventCard(
  event: EventSummary,
  area?: Area,
  demo?: EventsResponse['demo'],
  // When the list was current. Details refreshed later are newer.
  asOf?: string,
) {
  const saved = useSaved();
  const client = useQueryClient();
  const snapshot =
    area && demo ? summarySnapshot(event, area, demo, asOf) : null;
  // The list can be older or newer than what is already known of its event.
  const newest = (shown: EventSnapshot) =>
    newestEventSnapshot(event.id, [
      client.getQueryData<EventSnapshot>(['event-details', event.id]),
      shown,
      client.getQueryData<EventSnapshot>(['event-preview', event.id]),
    ]) ?? shown;
  return {
    // Call before opening details so they can show this event immediately.
    preview() {
      if (snapshot)
        client.setQueryData(['event-preview', event.id], newest(snapshot));
    },
    saved: !!saved.entries[event.id],
    saveReady: saved.ready,
    onSave: snapshot ? () => saved.store.toggle(newest(snapshot)) : undefined,
    saveFailed: !saved.ready && saved.error !== null,
    offline: useIsOffline(),
  };
}
