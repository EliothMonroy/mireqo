import { useRouter } from 'expo-router';
import { WelcomeScreen } from '../../features/onboarding/WelcomeScreen';
export default function WelcomeRoute() {
  const router = useRouter();
  // Not push: a second tap must not add the step twice.
  return <WelcomeScreen onStart={() => router.navigate('/onboarding/area')} />;
}
