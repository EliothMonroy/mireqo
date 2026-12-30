import { Pressable, StyleSheet, Text } from 'react-native';
import { spoken } from './spoken';
import { useTheme } from './theme';
import { t } from '../text';
export function Action({
  label,
  onPress,
  secondary = false,
  disabled = false,
  busy,
  busyLabel = t.common.refreshing,
  maxFontSizeMultiplier,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  // For work that a tap started: `busyLabel` replaces the label meanwhile.
  busy?: boolean;
  busyLabel?: string;
  maxFontSizeMultiplier?: number;
}) {
  const theme = useTheme();
  const off = disabled || !!busy;
  const text = busy ? busyLabel : label;
  return (
    <Pressable
      // Without it, Android names the button `busy`, also when it no longer is.
      accessibilityLabel={text}
      {...spoken({
        accessibilityRole: 'button',
        accessibilityState: { disabled: off, busy },
      })}
      // Says the new label where nothing else announces it.
      accessibilityLiveRegion={busy === undefined ? undefined : 'polite'}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary ? theme.accentSoft : theme.accent,
          opacity: off ? 0.45 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[
          styles.label,
          { color: secondary ? theme.text : theme.background },
        ]}
      >
        {text}
      </Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
