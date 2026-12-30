import { useNavigation, useRouter } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';
import { useOpenDiscover } from '../bootstrap/open-discover';
import { useOnboarding } from '../bootstrap/RootNavigator';
import { NotFoundScreen } from '../features/not-found/NotFoundScreen';
import { t } from '../text';
export default function NotFoundRoute() {
  const router = useRouter();
  const navigation = useNavigation();
  const openDiscover = useOpenDiscover();
  // Discover is not there to go to until onboarding ends.
  if (useOnboarding().pending)
    return (
      <NotFoundScreen
        label={t.common.continue}
        onLeave={() =>
          router.canGoBack() ? router.back() : router.replace('/onboarding')
        }
      />
    );
  return (
    <NotFoundScreen
      label={t.notFound.goToDiscover}
      onLeave={() => {
        // First: an event link can have started the app, with no tabs below it.
        if (router.canDismiss()) navigation.dispatch(StackActions.popToTop());
        openDiscover();
      }}
    />
  );
}
