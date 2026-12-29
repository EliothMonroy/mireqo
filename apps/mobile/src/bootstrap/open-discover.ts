import { useCallback } from 'react';
import { useNavigationContainerRef, useRouter } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';

// `popTo` and `pop` go back to the screens that are already there. The router
// cannot ask for it: with a list open, it would add a second Discover on top.
// Without tabs, after a start from a link, they replace the open screen. Made new
// each time, because a navigator acts only once on the same params object.
const discover = () =>
  StackActions.popTo('(tabs)', {
    screen: '(discover)',
    params: { screen: 'index', pop: true },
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
