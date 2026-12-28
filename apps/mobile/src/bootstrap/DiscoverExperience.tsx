import { useRouter } from 'expo-router';
import { useInterests } from '../data/interests-context';
import { useSavedProblem } from '../data/saved-context';
import { DiscoverScreen } from '../features/discover/DiscoverScreen';
import { AreaGate } from './AreaGate';
export function DiscoverExperience() {
  const router = useRouter();
  const { items, hydrating, problem } = useInterests();
  const savedProblem = useSavedProblem();
  return (
    <AreaGate>
      {(data, chooseArea) => (
        <DiscoverScreen
          data={data}
          // Choices made while loading are not yet the whole list.
          interests={hydrating ? [] : items}
          interestsProblem={problem}
          savedProblem={savedProblem}
          onChooseInterests={() => router.push('/interests')}
          onChangeArea={chooseArea}
          onOpen={({ interests, ...scope }) =>
            router.push({
              pathname: '/events',
              params: {
                ...scope,
                ...(interests ? { interests: interests.join() } : {}),
              },
            })
          }
        />
      )}
    </AreaGate>
  );
}
