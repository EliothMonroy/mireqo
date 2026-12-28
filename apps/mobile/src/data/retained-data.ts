import { useState } from 'react';
import type { UseBaseQueryResult } from '@tanstack/react-query';
import { CatalogError } from './catalog';
import { discoveryError } from './discovery-session';

// Keep prior successful content only while `key` is unchanged. A new browsing
// generation can fail without discarding usable rows from the same selection.
export function useRetainedData<T>(
  current: T | undefined,
  key: string,
): T | undefined {
  const [previous, setPrevious] = useState({ key, data: current });
  if (
    previous.key !== key ||
    (current !== undefined && current !== previous.data)
  )
    setPrevious({ key, data: current });
  return current ?? (previous.key === key ? previous.data : undefined);
}

/** A query of events that keeps its last content while `key` is unchanged. */
export function useRetainedQuery<Q extends UseBaseQueryResult>(
  query: Q,
  key: string,
) {
  const data: Q['data'] = useRetainedData(query.data, key);
  return {
    ...query,
    data,
    isPending: query.isPending && !data,
    message: discoveryError(query.error),
    stale: query.isPlaceholderData || (!query.data && !!data),
    // The request is no longer accepted and needs a new browsing context.
    restart:
      query.error instanceof CatalogError &&
      query.error.code === 'INVALID_REQUEST',
  };
}
