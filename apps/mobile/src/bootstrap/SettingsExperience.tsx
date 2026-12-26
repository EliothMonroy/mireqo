import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useDiscoverySession } from '../data/discovery-session';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { AreaSheet } from './AreaSheet';
// Not behind the area gate: appearance and About do not need an area.
export function SettingsExperience() {
  const router = useRouter();
  const data = useDiscoverySession();
  const [choosingArea, setChoosingArea] = useState(false);
  const location =
    data.selectedArea?.name ??
    (data.hydrating || data.areasLoading
      ? 'Loading…'
      : // A stored area may exist, so do not say that none is chosen.
        data.areasError || data.persistenceError
        ? 'Could not be loaded'
        : 'Choose an area');
  return (
    <>
      <SettingsScreen
        location={location}
        locationProblem={
          data.persistenceError
            ? {
                message: data.persistenceError,
                label: 'Retry local preferences',
                onPress: data.retryPersistence,
              }
            : null
        }
        onChooseArea={() => setChoosingArea(true)}
        onChooseInterests={() => router.push('/interests')}
        onOpenAbout={() => router.push('/about')}
      />
      <AreaSheet
        data={data}
        visible={choosingArea}
        onClose={() => setChoosingArea(false)}
      />
    </>
  );
}
