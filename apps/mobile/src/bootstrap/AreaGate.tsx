import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';
import type { Area } from '@mireqo/contracts';
import {
  useDiscoverySession,
  type DiscoverySession,
} from '../data/discovery-session';
import { LocationSelector } from '../features/location/LocationSelector';
import { useTheme } from '../ui/theme';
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
          accessibilityLabel="Restoring your area"
          color={theme.accent}
        />
      </View>
    );
  const selector = (
    <LocationSelector
      areas={data.areas}
      selectedId={data.selectedArea?.id}
      loading={data.areasLoading}
      error={data.areasError}
      persistenceError={data.persistenceError}
      onRetryPersistence={data.retryPersistence}
      onRetry={data.retryAreas}
      onSelect={(id) => {
        data.selectArea(id);
        setChoosingArea(false);
      }}
      onClose={data.selectedArea ? () => setChoosingArea(false) : undefined}
    />
  );
  const { selectedArea } = data;
  if (!selectedArea) return selector;
  return (
    <>
      {children({ ...data, selectedArea }, () => setChoosingArea(true))}
      <Modal
        visible={choosingArea}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setChoosingArea(false)}
      >
        {selector}
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
