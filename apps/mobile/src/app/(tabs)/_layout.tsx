import { Platform, Text, type ColorValue, type TextStyle } from 'react-native';
import { Tabs } from 'expo-router';
import { useTheme } from '../../ui/theme';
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
export default function MainTabs() {
  const theme = useTheme();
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
        tabBarLabelStyle: { fontSize: 14 },
        tabBarItemStyle: { minHeight: 48 },
        // Four larger labels would be cut off, like the icons above.
        tabBarAllowFontScaling: false,
      }}
    >
      <Tabs.Screen
        name="(discover)"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color }) => <TabIcon glyph="◇" color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => (
            <TabIcon glyph="⌕" color={color} style={searchIcon} />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: 'Saved',
          tabBarIcon: ({ color }) => <TabIcon glyph="♡" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          // Not a gear: that one can be drawn as an emoji.
          tabBarIcon: ({ color }) => <TabIcon glyph="≡" color={color} />,
        }}
      />
    </Tabs>
  );
}
