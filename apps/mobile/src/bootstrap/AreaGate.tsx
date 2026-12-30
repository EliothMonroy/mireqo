import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { Area } from '@mireqo/contracts';
import {
  useDiscoverySession,
  type DiscoverySession,
} from '../data/discovery-session';
import { LocationSelector } from '../features/location/LocationSelector';
import { useTheme } from '../ui/theme';
import { AreaSheet } from './AreaSheet';
import { t } from '../text';
// Screens behind the gate always have a selected area and can change it.
export function AreaGate({
  children,
}: {
  children: (
    data: DiscoverySession & { selectedArea: Area },
    chooseArea: () => void,
  ) => ReactNode;
}) {
  const data = useDiscoverySession();
  const theme = useTheme();
  const [choosingArea, setChoosingArea] = useState(false);
  if (data.hydrating)
    return (
      <View style={[styles.loading, { backgroundColor: theme.background }]}>
        <ActivityIndicator
          accessibilityLabel={t.location.restoring}
          color={theme.accent}
        />
      </View>
    );
  const { selectedArea } = data;
  if (!selectedArea)
    return (
      <LocationSelector data={data} onChosen={() => setChoosingArea(false)} />
    );
  return (
    <>
      {children({ ...data, selectedArea }, () => setChoosingArea(true))}
      <AreaSheet
        data={data}
        visible={choosingArea}
        onClose={() => setChoosingArea(false)}
      />
    </>
  );
}
const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
