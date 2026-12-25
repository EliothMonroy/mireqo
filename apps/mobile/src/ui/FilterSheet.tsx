import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { pickDay, remainingRange } from '../domain/calendar';
import { categories } from '../domain/discovery-filters';
import {
  defaultFilters,
  isCompleteFilters,
  rangeLabel,
  searchDates,
  searchPrices,
  searchTimes,
  toggleCategory,
  type SearchFilters,
} from '../domain/search-filters';
import { Action } from './Action';
import { Calendar } from './Calendar';
import { Chip, chipStyles } from './Chip';
import { useTheme } from './theme';

// Edits stay in this draft until Apply; closing the sheet unmounts it.
export function FilterSheet({
  applied,
  today,
  hiddenSection,
  onApply,
  onClose,
}: {
  applied: SearchFilters;
  today?: string;
  // A condition the screen fixes cannot be changed here.
  hiddenSection?: 'date' | 'category' | 'price';
  onApply: (filters: SearchFilters) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [edited, setDraft] = useState(applied);
  // The local day can change while a custom date is applied or being chosen.
  const draft = today
    ? { ...edited, range: remainingRange(edited.range, today) }
    : edited;
  const complete = isCompleteFilters(draft);
  const section = (title: string, children: ReactNode) => (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: theme.text }]}
      >
        {title}
      </Text>
      <View style={chipStyles.row}>{children}</View>
    </View>
  );
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <View style={[styles.header, { borderColor: theme.border }]}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
          style={[styles.title, { color: theme.text }]}
        >
          Filters
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close filters without applying"
          onPress={onClose}
          style={styles.close}
        >
          <Text
            maxFontSizeMultiplier={1.6}
            style={{ color: theme.text, fontSize: 16 }}
          >
            Close
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {hiddenSection !== 'date' &&
          section(
            'Date',
            searchDates.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                accessibilityLabel={`Date: ${item.label}`}
                selected={draft.date === item.id}
                onPress={() =>
                  setDraft({
                    ...draft,
                    date: item.id,
                    range: item.id === 'custom' ? draft.range : null,
                  })
                }
              />
            )),
          )}
        {hiddenSection !== 'date' && draft.date === 'custom' && (
          <View style={styles.calendar}>
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.hint, { color: theme.muted }]}
            >
              {!today
                ? 'The calendar is available once events have loaded.'
                : !draft.range
                  ? 'Choose a day.'
                  : draft.range.from === draft.range.to
                    ? `${rangeLabel(draft.range, today)}. Choose a later day to make a range.`
                    : rangeLabel(draft.range, today)}
            </Text>
            {today && (
              <Calendar
                today={today}
                range={draft.range}
                onPick={(day) =>
                  setDraft({ ...draft, range: pickDay(draft.range, day) })
                }
              />
            )}
          </View>
        )}
        {hiddenSection !== 'category' &&
          section(
            'Category',
            categories.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                accessibilityLabel={`Category: ${item.label}`}
                selected={draft.category.includes(item.id)}
                onPress={() => setDraft(toggleCategory(draft, item.id))}
              />
            )),
          )}
        {hiddenSection !== 'price' &&
          section(
            'Price',
            searchPrices.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                accessibilityLabel={`Price: ${item.label}`}
                selected={draft.price === item.id}
                onPress={() => setDraft({ ...draft, price: item.id })}
              />
            )),
          )}
        {section(
          'Time of day',
          searchTimes.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              accessibilityLabel={`Time: ${item.label}`}
              selected={draft.time === item.id}
              onPress={() => setDraft({ ...draft, time: item.id })}
            />
          )),
        )}
      </ScrollView>
      {/* The footer stays on screen, so its text is capped like the title. */}
      <View style={[styles.footer, { borderColor: theme.border }]}>
        <View style={styles.button}>
          <Action
            secondary
            label="Reset"
            maxFontSizeMultiplier={1.6}
            onPress={() => setDraft(defaultFilters)}
          />
        </View>
        <View style={styles.button}>
          <Action
            label="Apply filters"
            maxFontSizeMultiplier={1.6}
            disabled={!complete}
            onPress={() => onApply(draft)}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  title: { fontSize: 24, fontWeight: '600', flexShrink: 1 },
  close: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 16,
    gap: 24,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  section: { gap: 12 },
  heading: { fontSize: 18, fontWeight: '600' },
  // Reaches into the side padding so days stay 48 wide on 360-wide screens.
  calendar: { gap: 8, marginHorizontal: -12 },
  hint: { fontSize: 14, lineHeight: 21, paddingHorizontal: 12 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
  },
  button: { flexGrow: 1, flexBasis: 140 },
});
