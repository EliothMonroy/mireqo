import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  countFilters,
  filterChips,
  type SearchFilters,
} from '../domain/search-filters';
import { Chip, chipStyles } from './Chip';
import { FilterSheet } from './FilterSheet';
import { Notice } from './ListStates';
import { useTheme } from './theme';

export function useFilterSheet() {
  // A new id gives every opening of the sheet a fresh draft.
  const [sheet, setSheet] = useState({ open: false, id: 0 });
  return {
    ...sheet,
    show: () => setSheet(({ id }) => ({ open: true, id: id + 1 })),
    close: () => setSheet(({ id }) => ({ open: false, id })),
  };
}
export function FilterButton({
  filters,
  expanded,
  onPress,
}: {
  filters: SearchFilters;
  expanded: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const count = countFilters(filters);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: count ? theme.accent : theme.accentSoft },
      ]}
    >
      <Text
        style={[styles.text, { color: count ? theme.background : theme.text }]}
      >
        {count ? `Filters (${count})` : 'Filters'}
      </Text>
    </Pressable>
  );
}
// Applied filters, each removable.
export function FilterChips({
  filters,
  today,
  onChange,
}: {
  filters: SearchFilters;
  today?: string;
  onChange: (filters: SearchFilters) => void;
}) {
  const chips = filterChips(filters, today);
  if (!chips.length) return null;
  return (
    <View style={chipStyles.row}>
      {chips.map((chip) => (
        <Chip
          key={chip.key}
          label={`${chip.label}  ×`}
          accessibilityLabel={`Remove filter: ${chip.label}`}
          onPress={() => onChange(chip.without)}
        />
      ))}
    </View>
  );
}
// Shown while a chosen custom date is left out because its days have passed.
export function PassedDateNotice({
  chosen,
  inEffect,
}: {
  chosen: SearchFilters;
  inEffect: SearchFilters;
}) {
  return chosen.date === 'custom' && inEffect.date !== 'custom' ? (
    <Notice message="The date you chose has passed, so it was removed." />
  ) : null;
}
export function FilterModal({
  sheet,
  applied,
  today,
  hiddenSection,
  onApply,
}: {
  sheet: ReturnType<typeof useFilterSheet>;
  applied: SearchFilters;
  today?: string;
  hiddenSection?: 'date' | 'category' | 'price';
  onApply: (filters: SearchFilters) => void;
}) {
  return (
    <Modal
      visible={sheet.open}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={sheet.close}
    >
      <FilterSheet
        key={sheet.id}
        applied={applied}
        today={today}
        hiddenSection={hiddenSection}
        onClose={sheet.close}
        onApply={(next) => {
          onApply(next);
          sheet.close();
        }}
      />
    </Modal>
  );
}
const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: { fontSize: 14, fontWeight: '700' },
});
