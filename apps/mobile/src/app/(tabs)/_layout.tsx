import {
  Platform,
  Text,
  useWindowDimensions,
  type ColorValue,
  type TextStyle,
} from 'react-native';
import { Tabs } from 'expo-router';
import { useTheme } from '../../ui/theme';
import { language, t } from '../../text';
// iOS draws this glyph at about half the size of the other tab icons.
const searchIcon =
  Platform.OS === 'ios' ? { fontSize: 30, lineHeight: 32 } : undefined;
// The tab bar has a fixed height, so larger text would push the icons out of it.
function TabIcon({
  glyph,
  color,
  style,
}: {
  glyph: string;
  color: ColorValue;
  style?: TextStyle;
}) {
  return (
    <Text allowFontScaling={false} style={[{ color, fontSize: 20 }, style]}>
      {glyph}
    </Text>
  );
}
const label = (tab: string, place: number) => ({
  title: tab,
  // The navigator would say it in English.
  tabBarAccessibilityLabel:
    Platform.OS === 'ios' ? t.tabs.label(tab, place, 4) : undefined,
});
export default function MainTabs() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // "Configuración" would be cut off at 14, and at 12 on a zoomed small phone.
  const spanishSize = width < 360 ? 10 : 12;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
        tabBarLabelStyle: { fontSize: language === 'es' ? spanishSize : 14 },
        tabBarItemStyle: { minHeight: 48 },
        // Four larger labels would be cut off, like the icons above.
        tabBarAllowFontScaling: false,
      }}
    >
      <Tabs.Screen
        name="(discover)"
        options={{
          ...label(t.tabs.discover, 1),
          tabBarIcon: ({ color }) => <TabIcon glyph="◇" color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          ...label(t.tabs.search, 2),
          tabBarIcon: ({ color }) => (
            <TabIcon glyph="⌕" color={color} style={searchIcon} />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          ...label(t.tabs.saved, 3),
          tabBarIcon: ({ color }) => <TabIcon glyph="♡" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          ...label(t.tabs.settings, 4),
          // Not a gear: that one can be drawn as an emoji.
          tabBarIcon: ({ color }) => <TabIcon glyph="≡" color={color} />,
        }}
      />
    </Tabs>
  );
}
