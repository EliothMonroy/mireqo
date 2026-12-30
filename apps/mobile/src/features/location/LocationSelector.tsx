import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DiscoverySession } from '../../data/discovery-session';
import { areaContext, areaName } from '../../domain/names';
import { useTheme } from '../../ui/theme';
import { Notice } from '../../ui/ListStates';
import { screenStyles } from '../../ui/screen-styles';
import { MyLocation } from './MyLocation';
import { useMyLocation } from './useMyLocation';
import { t } from '../../text';
export function LocationSelector({
  data,
  title,
  open = true,
  onChosen,
  onClose,
}: {
  data: DiscoverySession;
  // Replaces the picture, the heading and the question under it.
  title?: string;
  // False while a closed sheet slides away.
  open?: boolean;
  onChosen: () => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const { areaProblem, selectedArea } = data;
  const myLocation = useMyLocation(data.areas, open, select);
  function select(id: string) {
    myLocation.stop();
    data.selectArea(id);
    // A choice is not kept until the stored area has been read: stay here,
    // with the message and its retry when the reading failed.
    if (selectedArea || !(data.hydrating || areaProblem)) onChosen();
  }
  return (
    <SafeAreaView
      style={[screenStyles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView
        contentContainerStyle={[screenStyles.content, styles.content]}
      >
        <View style={styles.top}>
          <Text style={[styles.brand, { color: theme.accent }]}>MIREQO</Text>
          {onClose && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.location.close}
              onPress={onClose}
              style={screenStyles.touchTarget}
            >
              <Text
                maxFontSizeMultiplier={1.6}
                style={{ color: theme.text, fontSize: 16 }}
              >
                {t.common.close}
              </Text>
            </Pressable>
          )}
        </View>
        {!onClose && !title && (
          <Image
            accessible={false}
            source={require('../../../assets/catalog/market.jpg')}
            style={styles.hero}
          />
        )}
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={title ? 1.6 : 2.2}
          style={[screenStyles.title, styles.title, { color: theme.text }]}
        >
          {title ?? (onClose ? t.location.sheetTitle : t.location.firstTitle)}
        </Text>
        <Text style={[styles.description, { color: theme.muted }]}>
          {t.location.explanation}
        </Text>
        {!title && (
          <Text style={[styles.eyebrow, { color: theme.accent }]}>
            {t.location.question}
          </Text>
        )}
        {(data.areasLoading || data.hydrating) && (
          <ActivityIndicator
            accessibilityLabel={t.location.loading}
            color={theme.accent}
          />
        )}
        {data.areasError && (
          <Notice
            message={data.areasError}
            label={t.location.retry}
            onPress={data.retryAreas}
          />
        )}
        {areaProblem && <Notice {...areaProblem} />}
        {data.areas.length > 0 && (
          <MyLocation {...myLocation} onExplore={select} />
        )}
        {data.areas.map((area, index) => (
          <Pressable
            key={area.id}
            accessibilityRole="button"
            accessibilityLabel={t.location.choose(
              areaName(area),
              areaContext(area),
            )}
            accessibilityState={{ selected: area.id === selectedArea?.id }}
            onPress={() => select(area.id)}
            style={({ pressed }) => [
              styles.area,
              {
                backgroundColor:
                  area.id === selectedArea?.id
                    ? theme.accentSoft
                    : theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View
              style={[styles.number, { backgroundColor: theme.background }]}
            >
              <Text style={[styles.numberText, { color: theme.accent }]}>
                {String(index + 1).padStart(2, '0')}
              </Text>
            </View>
            <View style={styles.areaText}>
              <Text style={[styles.areaName, { color: theme.text }]}>
                {areaName(area)}
              </Text>
              <Text style={[styles.context, { color: theme.muted }]}>
                {areaContext(area)}
              </Text>
            </View>
            <Text
              accessibilityElementsHidden
              style={[styles.arrow, { color: theme.accent }]}
            >
              {area.id === selectedArea?.id ? '✓' : '↗'}
            </Text>
          </Pressable>
        ))}
        <View style={[styles.demo, { borderColor: theme.border }]}>
          <Text style={[styles.demoTitle, { color: theme.text }]}>
            {t.location.demoTitle}
          </Text>
          <Text style={[styles.demoText, { color: theme.muted }]}>
            {t.common.demoIntroduction}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  content: { maxWidth: 640 },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  brand: { fontSize: 14, fontWeight: '800', letterSpacing: 3 },
  hero: { width: '100%', height: 165, borderRadius: 24, marginBottom: 28 },
  title: { lineHeight: 40, marginBottom: 14 },
  description: { fontSize: 16, lineHeight: 24, marginBottom: 28 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginBottom: 14,
  },
  area: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
  },
  number: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontSize: 12, fontWeight: '600' },
  areaText: { flex: 1, gap: 4 },
  areaName: { fontSize: 20, fontWeight: '600', letterSpacing: -0.3 },
  context: { fontSize: 13, lineHeight: 18 },
  arrow: { fontSize: 22 },
  demo: { borderTopWidth: 1, marginTop: 24, paddingTop: 22, gap: 8 },
  demoTitle: { fontSize: 14, fontWeight: '600' },
  demoText: { fontSize: 13, lineHeight: 20 },
});
