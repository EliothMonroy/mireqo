import type { Area, EventSummary, EventsResponse } from '@mireqo/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { summarySnapshot, type EventSnapshot } from '../domain/saved-event';
import { useSaved } from './saved-context';

// Saved state and detail preview for an event shown in a catalog list.
export function useEventCard(
  event: EventSummary,
  area?: Area,
  demo?: EventsResponse['demo'],
) {
  const saved = useSaved();
  const client = useQueryClient();
  const snapshot = area && demo ? summarySnapshot(event, area, demo) : null;
  return {
    // Call before opening details so they can show this summary immediately.
    preview() {
      if (snapshot && !client.getQueryData(['event-details', event.id]))
        client.setQueryData(['event-preview', event.id], snapshot);
    },
    saved: !!saved.entries[event.id],
    saveReady: saved.ready,
    onSave: snapshot
      ? () =>
          saved.store.toggle(
            client.getQueryData<EventSnapshot>(['event-details', event.id]) ??
              snapshot,
          )
      : undefined,
    error: saved.error,
    retry: () => saved.store.retry(),
  };
}
