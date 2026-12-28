import { useRouter } from 'expo-router';
import { useDiscoverySession } from '../data/discovery-session';
import { useInterests } from '../data/interests-context';
import { InterestsScreen } from '../features/interests/InterestsScreen';
import { LocationSelector } from '../features/location/LocationSelector';
import { useOnboarding } from './RootNavigator';

export function OnboardingArea() {
  const router = useRouter();
  const data = useDiscoverySession();
  return (
    <LocationSelector
      data={data}
      title="Where do you want to explore?"
      onChosen={() => router.navigate('/onboarding/interests')}
    />
  );
}
export function OnboardingInterests() {
  const { finish } = useOnboarding();
  const { areaProblem } = useDiscoverySession();
  const { items } = useInterests();
  return (
    <InterestsScreen
      doneLabel={items.length ? 'Continue' : 'Skip'}
      areaProblem={areaProblem}
      onDone={finish}
    />
  );
}
