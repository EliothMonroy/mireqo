import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { DiscoveryCategory } from '@mireqo/contracts';
import { categories } from '../../domain/discovery-filters';
import { searchSuggestions } from '../../domain/search-filters';
import { Chip, chipStyles } from '../../ui/Chip';
import { Heading } from '../../ui/Headings';
import { screenStyles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import { t } from '../../text';

// Local suggestions, set apart from results in their own bordered panel.
export function Suggestions({
  recent,
  text,
  onRecent,
  onCategory,
}: {
  recent: string[];
  text: string;
  onRecent: (value: string) => void;
  onCategory: (id: DiscoveryCategory) => void;
}) {
  const theme = useTheme();
  const matches = searchSuggestions(recent, text);
  if (!matches.recent.length && !matches.categories.length) return null;
  const row = (
    key: string,
    kind: string,
    value: string,
    label: string,
    onPress: () => void,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.suggestion, { borderColor: theme.border }]}
    >
      <Text style={[styles.value, { color: theme.text }]}>{value}</Text>
      <Text style={{ color: theme.muted, fontSize: 13 }}>{kind}</Text>
    </Pressable>
  );
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: theme.surface, borderColor: theme.accent },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.eyebrow, { color: theme.accent }]}
      >
        {t.search.suggestions}
      </Text>
      {matches.recent.map((value) =>
        row(
          `recent-${value}`,
          t.search.recentSearch,
          value,
          t.search.suggestedSearch(value),
          () => onRecent(value),
        ),
      )}
      {matches.categories.map((category) =>
        row(
          `category-${category.id}`,
          t.search.categoryFilter,
          category.label,
          t.search.suggestedCategory(category.label),
          () => onCategory(category.id),
        ),
      )}
    </View>
  );
}
// The state before any search: history and category shortcuts.
export function SearchStart({
  recent,
  onRecent,
  onRemove,
  onClear,
  onCategory,
}: {
  recent: string[];
  onRecent: (value: string) => void;
  onRemove: (value: string) => void;
  onClear: () => void;
  onCategory: (id: DiscoveryCategory) => void;
}) {
  const theme = useTheme();
  return (
    <View>
      {recent.length > 0 && (
        <View style={screenStyles.section}>
          <View style={screenStyles.row}>
            <Heading title={t.search.recent} maxFontSizeMultiplier={2.2} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.search.clearAllRecent}
              onPress={onClear}
              style={styles.clear}
            >
              <Text style={[styles.link, { color: theme.accent }]}>
                {t.search.clearAll}
              </Text>
            </Pressable>
          </View>
          <View>
            {recent.map((value) => (
              <View
                key={value}
                style={[styles.recent, { borderColor: theme.border }]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.search.searchFor(value)}
                  onPress={() => onRecent(value)}
                  style={styles.recentText}
                >
                  <Text style={[styles.value, { color: theme.text }]}>
                    {value}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.search.removeRecent(value)}
                  onPress={() => onRemove(value)}
                  style={screenStyles.touchTarget}
                >
                  <Text
                    maxFontSizeMultiplier={1.6}
                    style={{ color: theme.muted, fontSize: 22 }}
                  >
                    ×
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      )}
      <View style={screenStyles.section}>
        <Heading title={t.search.browse} maxFontSizeMultiplier={2.2} />
        <View style={chipStyles.row}>
          {categories.map((category) => (
            <Chip
              key={category.id}
              label={category.label}
              accessibilityLabel={t.search.showCategory(category.label)}
              onPress={() => onCategory(category.id)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 8 },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  suggestion: {
    minHeight: 48,
    paddingVertical: 10,
    borderTopWidth: 1,
    justifyContent: 'center',
  },
  value: { fontSize: 16, fontWeight: '600' },
  clear: { minHeight: 48, minWidth: 48, justifyContent: 'center' },
  link: { fontSize: 15, fontWeight: '600' },
  recent: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  recentText: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 12,
    justifyContent: 'center',
  },
});
