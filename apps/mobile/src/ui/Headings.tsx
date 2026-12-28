import { Text, type TextStyle } from 'react-native';
import { screenStyles } from './screen-styles';
import { useTheme } from './theme';

export function ScreenTitle({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={1.6}
      style={[screenStyles.title, { color: theme.text }]}
    >
      {title}
    </Text>
  );
}
/** Heads a section of a screen. */
export function Heading({
  title,
  maxFontSizeMultiplier,
  style,
}: {
  title: string;
  maxFontSizeMultiplier?: number;
  style?: TextStyle;
}) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[screenStyles.heading, { color: theme.text }, style]}
    >
      {title}
    </Text>
  );
}
