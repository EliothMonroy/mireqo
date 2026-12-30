import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { Notice } from './ListStates';
import { spoken } from './spoken';
import { useTheme } from './theme';
import { t } from '../text';
/** For a screen that already leaves a gap between its parts. */
export function EventNotice(props: ComponentProps<typeof Notice>) {
  return <Notice {...props} style={{ marginVertical: 0 }} />;
}
export function DetailPlaceholder() {
  const theme = useTheme();
  return (
    <View
      accessible
      {...spoken({
        accessibilityRole: 'progressbar',
        accessibilityState: { busy: true },
      })}
      accessibilityLabel={t.details.loading}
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
