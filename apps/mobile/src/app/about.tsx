import { useRouter } from 'expo-router';
import { AboutScreen } from '../features/settings/AboutScreen';
export default function AboutRoute() {
  const router = useRouter();
  return (
    <AboutScreen
      onDone={() =>
        router.canGoBack() ? router.back() : router.replace('/settings')
      }
    />
  );
}
