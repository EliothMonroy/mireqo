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
      const revision = store.revision(id);
      const snapshot = detailSnapshot(await getEventDetails(id, signal));
      if (!signal.aborted) store.enrich(snapshot, revision);
      return snapshot;
    },
    retry: false,
    staleTime: 60_000,
  });
}
export function detailsError(error: unknown) {
  return error instanceof CatalogError && error.code === 'NOT_FOUND'
    ? 'Current details are unavailable. Your saved event is still here.'
    : 'Could not refresh event details. Last-known information is shown when available.';
}
