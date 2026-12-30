import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useDiscoverySession } from '../data/discovery-session';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { areaName } from '../domain/names';
import { AreaSheet } from './AreaSheet';
import { t } from '../text';
// Not behind the area gate: appearance and About do not need an area.
export function SettingsExperience() {
  const router = useRouter();
  const data = useDiscoverySession();
  const [choosingArea, setChoosingArea] = useState(false);
  const location = data.selectedArea
    ? areaName(data.selectedArea)
    : data.hydrating || data.areasLoading
      ? t.common.loading
      : // A stored area may exist, so do not say that none is chosen.
        data.areasError || data.areaProblem
        ? t.common.notLoaded
        : t.settings.chooseArea;
  return (
    <>
      <SettingsScreen
        location={location}
        locationProblem={data.areaProblem}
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
