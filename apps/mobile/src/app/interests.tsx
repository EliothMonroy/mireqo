import { useRouter } from 'expo-router';
import { InterestsScreen } from '../features/interests/InterestsScreen';
export default function InterestsRoute() {
  const router = useRouter();
  return (
    <InterestsScreen
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
