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
import { areaName } from '../../domain/names';
import { Action } from '../../ui/Action';
import { Notice } from '../../ui/ListStates';
import { screenStyles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import type { LocationResult } from './useMyLocation';
import { t } from '../../text';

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
        label={t.location.use}
        busy={finding}
        busyLabel={t.location.finding}
        onPress={find}
      />
      <Text style={[screenStyles.copy, { color: theme.muted }]}>
        {t.location.useExplanation}
      </Text>
      {notice && <Notice {...notice} />}
    </View>
  );
}
function describe(result: LocationResult, onExplore: (areaId: string) => void) {
  switch (result.status) {
    case 'outside':
      return {
        message: t.location.outside(
          areaName(result.area),
          formatDistance(result.kilometers),
        ),
        label: t.location.explore(areaName(result.area)),
        onPress: () => onExplore(result.area.id),
      };
    case 'denied':
      return { message: t.location.notAllowed };
    case 'blocked':
      return {
        message: t.location.notAllowed,
        label: t.location.openSettings,
        onPress: () => void Linking.openSettings(),
      };
    case 'unavailable':
      return {
        message: t.location.notFound,
      };
  }
}
const styles = StyleSheet.create({ block: { gap: 10, marginBottom: 20 } });
