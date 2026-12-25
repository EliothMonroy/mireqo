import { useRouter } from 'expo-router';
import { DiscoverScreen } from '../features/discover/DiscoverScreen';
import { AreaGate } from './AreaGate';
export function DiscoverExperience() {
  const router = useRouter();
  return (
    <AreaGate>
      {(data, chooseArea) => (
        <DiscoverScreen
          data={data}
          onChangeArea={chooseArea}
          onOpen={(scope) =>
            router.push({ pathname: '/events', params: { ...scope } })
          }
        />
      )}
    </AreaGate>
  );
}
