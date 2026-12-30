import { Pressable, StyleSheet, Text, View } from 'react-native';
import { spoken } from './spoken';
import { useTheme } from './theme';

/** A row to choose: one of several (`radio`) or any number (`checkbox`). */
export function Choice({
  role,
  label,
  checked,
  onPress,
}: {
  role: 'radio' | 'checkbox';
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const text = [
    rowStyles.label,
    { color: checked ? theme.background : theme.text },
  ];
  return (
    <Pressable
      {...spoken({ accessibilityRole: role, accessibilityState: { checked } })}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        rowStyles.row,
        {
          backgroundColor: checked ? theme.accent : theme.surface,
          borderColor: checked ? theme.accent : theme.border,
        },
      ]}
    >
      <Text maxFontSizeMultiplier={2.5} style={text}>
        {label}
      </Text>
      <View style={styles.mark}>
        {checked && (
          <Text maxFontSizeMultiplier={2.5} style={text}>
            ✓
          </Text>
        )}
      </View>
    </Pressable>
  );
}
export const rowStyles = StyleSheet.create({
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
  label: { fontSize: 18, fontWeight: '600', flexShrink: 1 },
});
const styles = StyleSheet.create({
  mark: { minWidth: 24, marginLeft: 'auto', alignItems: 'flex-end' },
});
