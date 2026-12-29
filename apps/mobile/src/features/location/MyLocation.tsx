import { useEffect } from 'react';
import {
  AccessibilityInfo,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { formatDistance } from '../../domain/area-finder';
import { Action } from '../../ui/Action';
import { Notice } from '../../ui/ListStates';
import { screenStyles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import type { LocationResult } from './useMyLocation';

export function MyLocation({
  finding,
  result,
  find,
  onExplore,
}: {
  finding: boolean;
  result: LocationResult | null;
  find: () => void;
  onExplore: (areaId: string) => void;
}) {
  const theme = useTheme();
  const notice = result && describe(result, onExplore);
  const message = notice?.message;
  useEffect(() => {
    // Android announces a notice by itself.
    if (message && Platform.OS === 'ios')
      AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <View style={styles.block}>
      <Action
        label="Use My Location"
        busy={finding}
        busyLabel="Finding your area…"
        onPress={find}
      />
      <Text style={[screenStyles.copy, { color: theme.muted }]}>
        Finds the area you are in. Your location stays on this phone.
      </Text>
      {notice && <Notice {...notice} />}
    </View>
  );
}
function describe(result: LocationResult, onExplore: (areaId: string) => void) {
  switch (result.status) {
    case 'outside':
      return {
        message: `You’re outside the areas Mireqo covers. The closest is ${result.area.name}, ${formatDistance(result.kilometers)}.`,
        label: `Explore ${result.area.name}`,
        onPress: () => onExplore(result.area.id),
      };
    case 'denied':
      return { message: notAllowed };
    case 'blocked':
      return {
        message: notAllowed,
        label: 'Open Settings',
        onPress: () => void Linking.openSettings(),
      };
    case 'unavailable':
      return {
        message:
          'We couldn’t find your location. Try again, or choose an area below.',
      };
  }
}
const notAllowed =
  'Mireqo can’t see your location. Choose an area below instead.';
const styles = StyleSheet.create({ block: { gap: 10, marginBottom: 20 } });
