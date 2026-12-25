import { useState } from 'react';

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
