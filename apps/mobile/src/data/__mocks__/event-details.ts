import type { EventDetailsResponse } from '@mireqo/contracts';

export const { detailsError, useEventDetails } =
  jest.requireActual<typeof import('../event-details')>('../event-details');
export const getEventDetails = jest.fn<
  Promise<EventDetailsResponse>,
  [string, AbortSignal?]
>();
/** A batch is answered by `getEventDetails`. */
export async function getEventDetailsBatch(
  ids: string[],
  signal?: AbortSignal,
) {
  const items: EventDetailsResponse[] = [];
  const missing: string[] = [];
  for (const id of ids)
    try {
      items.push(await getEventDetails(id, signal));
    } catch (error) {
      // An aborted request has no answer at all.
      if (signal?.aborted) throw error;
      if ((error as { code?: string }).code === 'NOT_FOUND') missing.push(id);
    }
  return { items, missing };
}
