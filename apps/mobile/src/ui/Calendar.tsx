import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  addMonths,
  monthOf,
  monthWeeks,
  type DateRange,
} from '../domain/calendar';
import { screenStyles } from './screen-styles';
import { useTheme } from './theme';
import { locale, t } from '../text';

// Built once: making one is slow on phones, and there is one label for each day.
const formatWith = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: 'UTC',
  });
  return (date: string) => formatter.format(new Date(`${date}T12:00:00Z`));
};
const monthTitle = formatWith({ month: 'long', year: 'numeric' });
const dayLabel = formatWith({
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

/** One month of days. `today` is the first day that can be chosen. */
export function Calendar({
  today,
  range,
  onPick,
}: {
  today: string;
  range: DateRange | null;
  onPick: (day: string) => void;
}) {
  const theme = useTheme();
  const [month, setMonth] = useState(() => monthOf(range?.from ?? today));
  const name = monthTitle(`${month}-01`);
  // Spanish months are written in lower case; this one stands alone.
  const title = name.charAt(0).toUpperCase() + name.slice(1);
  const first = month <= monthOf(today);
  const arrow = (label: string, symbol: string, step: number, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => setMonth(addMonths(month, step))}
      style={[screenStyles.touchTarget, { opacity: off ? 0.3 : 1 }]}
    >
      <Text
        maxFontSizeMultiplier={1.6}
        style={[styles.symbol, { color: theme.accent }]}
      >
        {symbol}
      </Text>
    </Pressable>
  );
  return (
    <View>
      <View style={styles.header}>
        {arrow(t.filters.previousMonth, '‹', -1, first)}
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          maxFontSizeMultiplier={1.8}
          style={[styles.title, { color: theme.text }]}
        >
          {title}
        </Text>
        {arrow(t.filters.nextMonth, '›', 1, false)}
      </View>
      <View
        style={styles.week}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {t.filters.weekdays.map((day) => (
          <Text
            key={day}
            maxFontSizeMultiplier={1.4}
            style={[styles.weekday, { color: theme.muted }]}
          >
            {day}
          </Text>
        ))}
      </View>
      {monthWeeks(month).map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map((day, column) => {
            if (!day) return <View key={column} style={styles.cell} />;
            const past = day < today;
            const selected = !!range && day >= range.from && day <= range.to;
            const edge = day === range?.from || day === range?.to;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={dayLabel(day)}
                accessibilityState={{ selected, disabled: past }}
                disabled={past}
                onPress={() => onPick(day)}
                style={[
                  styles.cell,
                  // The outline marks days inside a range; the fill alone is too faint.
                  selected && {
                    backgroundColor: edge ? theme.accent : theme.accentSoft,
                    borderWidth: 1,
                    borderColor: theme.accent,
                  },
                  day === today && {
                    borderWidth: 2,
                    borderColor: theme.accent,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.8}
                  style={[
                    styles.day,
                    {
                      color: edge ? theme.background : theme.text,
                      opacity: past ? 0.3 : 1,
                      textDecorationLine: past ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {Number(day.slice(8))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '600' },
  symbol: { fontSize: 28 },
  week: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 6,
  },
  cell: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  day: { fontSize: 16, fontWeight: '600' },
});
