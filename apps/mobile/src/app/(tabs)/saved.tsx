import { useIsFocused } from 'expo-router';
import { useNavigationState } from 'expo-router/react-navigation';
import { useOpenDiscover } from '../../bootstrap/open-discover';
import { SavedScreen } from '../../features/saved/SavedScreen';
export default function SavedRoute() {
  // The tab stays mounted behind other tabs. An open event does not count as
  // hiding it, because swiping back on iOS shows Saved before it has focus.
  const selected = useNavigationState(
    ({ routes, index }) => routes[index]?.name === 'saved',
  );
  // On opening, the selected tab is known one render after the focus.
  const focused = useIsFocused();
  return (
    <SavedScreen visible={focused || selected} onExplore={useOpenDiscover()} />
  );
}
