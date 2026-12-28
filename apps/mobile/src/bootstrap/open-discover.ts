import { useCallback } from 'react';
import { useNavigationContainerRef, useRouter } from 'expo-router';
import { CommonActions } from 'expo-router/react-navigation';

// `pop` goes back to the screens that are already there. `router.navigate` cannot
// ask for it: with a list open, it would add a second Discover on top. Made new
// each time, because a navigator acts only once on the same params object.
const discover = () =>
  CommonActions.navigate({
    name: '(tabs)',
    params: { screen: '(discover)', params: { screen: 'index', pop: true } },
    pop: true,
  });
/** Shows Discover with nothing behind it, whatever is open now. */
export function useOpenDiscover() {
  const navigation = useNavigationContainerRef();
  const router = useRouter();
  return useCallback(() => {
    if (navigation.isReady()) navigation.dispatch(discover());
    // The app is still starting, so nothing is open yet.
    else router.navigate('/');
  }, [navigation, router]);
}
