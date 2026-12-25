import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from './theme';
export function Chip({
  label,
  onPress,
  selected = false,
  accessibilityLabel = label,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.accent : theme.surface,
          borderColor: selected ? theme.accent : theme.border,
        },
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: selected ? theme.background : theme.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export const chipStyles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
const styles = StyleSheet.create({
  chip: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: { fontSize: 14, fontWeight: '600' },
});
