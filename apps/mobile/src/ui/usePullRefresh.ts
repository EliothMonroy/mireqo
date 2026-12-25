import { useState } from 'react';

// The spinner is for a pull only: turning it on from code makes iOS move the
// content down and leave it there.
export function usePullRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  function onRefresh() {
    setRefreshing(true);
    const done = () => setRefreshing(false);
    void refresh().then(done, done);
  }
  return { refreshing, onRefresh };
}
