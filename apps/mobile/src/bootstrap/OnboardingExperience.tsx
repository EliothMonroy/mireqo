import { useRouter } from 'expo-router';
import { useDiscoverySession } from '../data/discovery-session';
import { useInterests } from '../data/interests-context';
import { InterestsScreen } from '../features/interests/InterestsScreen';
import { AreaSelector } from './AreaSheet';
import { useOnboarding } from './RootNavigator';

export function OnboardingArea() {
  const router = useRouter();
  const data = useDiscoverySession();
  return (
    <AreaSelector
      data={data}
      title="Where do you want to explore?"
      onChosen={() => router.navigate('/onboarding/interests')}
    />
  );
}
export function OnboardingInterests() {
  const { finish } = useOnboarding();
  const { persistenceError, retryPersistence } = useDiscoverySession();
  const { items } = useInterests();
  return (
    <InterestsScreen
      doneLabel={items.length ? 'Continue' : 'Skip'}
      areaProblem={
        persistenceError
          ? {
              message: persistenceError,
              label: 'Retry local preferences',
              onPress: retryPersistence,
            }
          : null
      }
      onDone={finish}
    />
  );
}
