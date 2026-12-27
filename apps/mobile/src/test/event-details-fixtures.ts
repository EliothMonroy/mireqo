import type { EventDetailsResponse } from '@mireqo/contracts';

/** Stands in for `data/event-details`: a batch is answered by `getEventDetails`. */
export function fakeEventDetails() {
  const getEventDetails = jest.fn<
    Promise<EventDetailsResponse>,
    [string, AbortSignal?]
  >();
  return {
    getEventDetails,
    async getEventDetailsBatch(ids: string[], signal?: AbortSignal) {
      const items: EventDetailsResponse[] = [];
      const missing: string[] = [];
      for (const id of ids)
        try {
          items.push(await getEventDetails(id, signal));
        } catch (error) {
          // An aborted request has no answer at all.
          if (signal?.aborted) throw error;
          if ((error as { code?: string }).code === 'NOT_FOUND')
            missing.push(id);
        }
      return { items, missing };
    },
  };
}
