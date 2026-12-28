import {
  parseEventDetailsBatchResponse,
  parseEventDetailsResponse,
} from '@mireqo/contracts';
import { useQuery } from '@tanstack/react-query';
import { CatalogError, request } from './catalog';
import { detailSnapshot } from '../domain/saved-event';
import { useSaved } from './saved-context';
export async function getEventDetails(
  id: string,
  signal?: AbortSignal,
  ownLimit?: boolean,
) {
  const result = parseEventDetailsResponse(
    await request(`/v1/events/${encodeURIComponent(id)}`, signal, ownLimit),
  );
  if (result.event.id !== id) throw new Error('Event identity mismatch');
  return result;
}
/**
 * Requested IDs in neither list of the result could not be read. Only the saved
 * refresh uses this, with its own time limit and its own smaller second request.
 */
export async function getEventDetailsBatch(
  ids: string[],
  signal?: AbortSignal,
) {
  // Valid IDs need no encoding, which would triple the length of each colon.
  const query = ids.map((id) => `id=${id}`).join('&');
  return parseEventDetailsBatchResponse(
    await request(`/v1/event-details?${query}`, signal, true),
    ids,
  );
}
export function useEventDetails(id: string) {
  const { store } = useSaved();
  return useQuery({
    queryKey: ['event-details', id],
    queryFn: async ({ signal }) => {
      // A list that loads during the request can know a newer date.
      const capturedAt = new Date().toISOString();
      const snapshot = {
        ...detailSnapshot(await getEventDetails(id, signal)),
        capturedAt,
      };
      // The revision of now, so that an event saved during the request gets its
      // details too. One that is no longer saved is left alone.
      if (!signal.aborted) store.enrich(snapshot, store.revision(id));
      return snapshot;
    },
    retry: false,
    staleTime: 60_000,
  });
}
export function detailsError(error: unknown, saved: boolean) {
  return error instanceof CatalogError && error.code === 'NOT_FOUND'
    ? saved
      ? 'Current details are unavailable. Your saved event is still here.'
      : 'This event is no longer in the catalog. Its last-known information is shown.'
    : 'Could not refresh event details. Last-known information is shown when available.';
}
