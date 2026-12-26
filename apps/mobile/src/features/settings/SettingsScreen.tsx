import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appearances } from '../../data/appearance';
import { useAppearance } from '../../data/appearance-context';
import { useInterests } from '../../data/interests-context';
import { categoryNames } from '../../domain/discovery-filters';
import { Notice } from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';

export function SettingsScreen({
  location,
  locationProblem = null,
  onChooseArea,
  onChooseInterests,
  onOpenAbout,
}: {
  location: string;
  locationProblem?: ComponentProps<typeof Notice> | null;
  onChooseArea: () => void;
  onChooseInterests: () => void;
  onOpenAbout: () => void;
}) {
  const theme = useTheme();
  const interests = useInterests();
  const appearance = useAppearance();
  // Choices made while loading are not yet the whole list.
  const interestNames = interests.hydrating
    ? 'Loading…'
    : categoryNames(interests.items) || 'None chosen';
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
          style={[styles.title, { color: theme.text }]}
        >
          Settings
        </Text>
        <View style={styles.section}>
          <Heading title="Discovery" />
          <Row title="Location" value={location} onPress={onChooseArea} />
          {locationProblem && <Notice {...locationProblem} />}
          <Row
            title="Interests"
            value={interestNames}
            onPress={onChooseInterests}
          />
          {interests.problem && <Notice {...interests.problem} />}
        </View>
        <View style={styles.section}>
          <Heading title="Appearance" />
          {appearance.problem && <Notice {...appearance.problem} />}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Appearance"
            style={styles.gap}
          >
            {appearances.map(({ id, label }) => {
              const checked = appearance.choice === id;
              const color = checked ? theme.background : theme.text;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ checked }}
                  onPress={() => appearance.choose(id)}
                  style={[
                    local.row,
                    {
                      backgroundColor: checked ? theme.accent : theme.surface,
                      borderColor: checked ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <View style={local.text}>
                    <Text
                      maxFontSizeMultiplier={2.5}
                      style={[local.label, { color }]}
                    >
                      {label}
                    </Text>
                  </View>
                  <View style={local.mark}>
                    {checked && (
                      <Text
                        maxFontSizeMultiplier={2.5}
                        style={[local.label, { color }]}
                      >
                        ✓
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.section}>
          <Heading title="About" />
          <Row title="About Mireqo" onPress={onOpenAbout} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
function Heading({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={1.6}
      style={[styles.heading, { color: theme.text }]}
    >
      {title}
    </Text>
  );
}
// A row that opens something.
function Row({
  title,
  value,
  onPress,
}: {
  title: string;
  value?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        local.row,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={local.text}>
        <Text
          maxFontSizeMultiplier={2.5}
          style={[local.label, { color: theme.text }]}
        >
          {title}
        </Text>
        {value && (
          <Text
            maxFontSizeMultiplier={2.5}
            style={[styles.copy, { color: theme.muted }]}
          >
            {value}
          </Text>
        )}
      </View>
      <Text
        maxFontSizeMultiplier={2.5}
        style={[local.label, { color: theme.accent }]}
      >
        →
      </Text>
    </Pressable>
  );
}
const local = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 4 },
  label: { fontSize: 18, fontWeight: '600' },
  mark: { minWidth: 24, alignItems: 'flex-end' },
});
