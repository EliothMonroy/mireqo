import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useInterests } from '../../data/interests-context';
import { categories } from '../../domain/discovery-filters';
import { Action } from '../../ui/Action';
import { Notice } from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';

export function InterestsScreen({
  onDone,
  doneLabel = 'Done',
  areaProblem,
}: {
  onDone: () => void;
  doneLabel?: string;
  // Shown where the area was chosen just before this screen.
  areaProblem?: { message: string; label: string; onPress: () => void } | null;
}) {
  const theme = useTheme();
  const { items, problem, store } = useInterests();
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={[styles.content, styles.gap]}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
          style={[styles.title, { color: theme.text }]}
        >
          What are you into?
        </Text>
        <Text style={[styles.copy, { color: theme.muted }]}>
          Pick any number. You will still see everything else.
        </Text>
        {areaProblem && <Notice {...areaProblem} />}
        {problem && <Notice {...problem} />}
        {categories.map((category) => {
          const checked = items.includes(category.id);
          const color = checked ? theme.background : theme.text;
          return (
            <Pressable
              key={category.id}
              accessibilityRole="checkbox"
              accessibilityLabel={category.label}
              accessibilityState={{ checked }}
              onPress={() => store.toggle(category.id)}
              style={[
                local.choice,
                {
                  backgroundColor: checked ? theme.accent : theme.surface,
                  borderColor: checked ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={2.5}
                style={[local.label, { color }]}
              >
                {category.label}
              </Text>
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
        <View style={local.done}>
          <Action label={doneLabel} onPress={onDone} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  label: { fontSize: 18, fontWeight: '600', flexShrink: 1 },
  // Apart from the choices, which look alike once chosen.
  done: { marginTop: 24 },
  mark: { minWidth: 24, marginLeft: 'auto', alignItems: 'flex-end' },
});
