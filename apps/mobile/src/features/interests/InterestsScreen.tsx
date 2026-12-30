import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useInterests } from '../../data/interests-context';
import { categories } from '../../domain/discovery-filters';
import { Action } from '../../ui/Action';
import { Choice } from '../../ui/Choice';
import { ScreenTitle } from '../../ui/Headings';
import { Notice } from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import { t } from '../../text';

export function InterestsScreen({
  onDone,
  doneLabel = t.common.done,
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
        <ScreenTitle title={t.interests.title} />
        <Text style={[styles.copy, { color: theme.muted }]}>
          {t.interests.explanation}
        </Text>
        {areaProblem && <Notice {...areaProblem} />}
        {problem && <Notice {...problem} />}
        {categories.map(({ id, label }) => (
          <Choice
            key={id}
            role="checkbox"
            label={label}
            checked={items.includes(id)}
            onPress={() => store.toggle(id)}
          />
        ))}
        <View style={local.done}>
          <Action label={doneLabel} onPress={onDone} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  // Apart from the choices, which look alike once chosen.
  done: { marginTop: 24 },
});
