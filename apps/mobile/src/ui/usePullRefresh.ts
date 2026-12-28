import { useState } from 'react';
import { useTheme } from './theme';

// The props of a RefreshControl. Its spinner is for a pull only: turning it on
// from code makes iOS move the content down and leave it there.
export function usePullRefresh(refresh: () => Promise<unknown>) {
  const { accent } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  function onRefresh() {
    setRefreshing(true);
    const done = () => setRefreshing(false);
    void refresh().then(done, done);
  }
  return { refreshing, onRefresh, tintColor: accent, colors: [accent] };
}
