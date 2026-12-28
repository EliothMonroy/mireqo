import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { Notice } from './ListStates';
import { useTheme } from './theme';
/** For a screen that already leaves a gap between its parts. */
export function EventNotice(props: ComponentProps<typeof Notice>) {
  return <Notice {...props} style={{ marginVertical: 0 }} />;
}
export function DetailPlaceholder() {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading event details"
      accessibilityState={{ busy: true }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ gap: 20 }}
      >
        <View
          style={{
            height: 240,
            borderRadius: 24,
            backgroundColor: theme.imageFallback,
          }}
        />
        {[90, 60, 80, 45].map((width) => (
          <View
            key={width}
            style={{
              height: 22,
              width: `${width}%`,
              borderRadius: 8,
              backgroundColor: theme.border,
            }}
          />
        ))}
      </View>
    </View>
  );
}
