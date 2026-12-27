import { useIsFocused } from 'expo-router';
import { SavedScreen } from '../../features/saved/SavedScreen';
export default function SavedRoute() {
  // The tab stays mounted behind other screens.
  return <SavedScreen focused={useIsFocused()} />;
}
